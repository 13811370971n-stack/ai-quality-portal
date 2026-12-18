"""
供应商 8D 审核 — 核心逻辑（无 Web 依赖，便于单独测试）。

分工是刻意的：
  * 大模型只判断每条准则（ok / part / no），并且必须给出页码；
  * 能数的东西全部由本模块计算 —— 结论、计数、阶段颜色、补充要求函。
    模型写出的结论无法核对；由逐条结果算出的结论与评分卡天然一致。

只读文字：报告中的图片只计数，标注为"未读取"，不做 OCR。

设计移植自 RCA Coach 的 supplier_review.py；准则按供应商 8D 场景重新编写
（通用 8D 方法，不含任何公司内部模板内容）。
"""
import datetime as _dt
import io
import re
import zipfile
from typing import Optional

MAX_FILE_BYTES = 25 * 1024 * 1024
MAX_PROMPT_CHARS = 50000
MIN_TEXT_CHARS = 200
PHASES = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8']

PHASE_NAMES = {'D1': '团队', 'D2': '问题描述', 'D3': '围堵', 'D4': '根本原因',
               'D5': '纠正措施', 'D6': '效果验证', 'D7': '预防再发', 'D8': '关闭'}

# 每阶段准则：(级别, 简短标签, 给模型判断的准则全文)。编号 = 阶段.序号（从 1 开始）。
#   MUST   —— 不满足则该阶段不成立，任一 MUST 未满足 → 退回
#   SHOULD —— 应当做到；缺口只导致"有条件接受"，不导致退回
CRITERIA = {
    'D1': [
        ('MUST', '成员及职责明确', '团队成员有姓名和具体职责'),
        ('MUST', '跨职能团队', '成员来自质量、工艺/工程、生产等不同职能，不是同一部门'),
        ('SHOULD', '技能覆盖', '团队具备分析该问题所需的工艺、模具/设备、检测和数据分析能力'),
        ('SHOULD', '组长与运作机制', '指定了组长，并有会议节奏或升级路径'),
    ],
    'D2': [
        ('MUST', '5W2H 问题描述且前后一致', '问题描述按 5W2H 完整；报告中的数量、批次、序列号、日期前后一致'),
        ('MUST', '缺陷定义可测量', '缺陷有可测量的判定标准（规格值、测试方法、判定条件）'),
        ('SHOULD', 'Is / Is-Not 分析', '有 Is/Is-Not（是/不是）对比分析，两栏都有内容'),
        ('MUST', '发生规模与基线', '给出不良数量、涉及批次或日期范围、不良率等基线数据'),
    ],
    'D3': [
        ('SHOULD', '风险评估', '评估了对客户的影响，以及潜在受影响范围（同批次、同模具、同工艺的产品）'),
        ('MUST', '围堵范围完整并已实施', '围堵已实施（不只是计划），覆盖供应商库存、在制品、成品、在途品和客户端库存'),
        ('MUST', '围堵有效性有数据', '给出各处的筛选数量、发现的不良数量及筛选方法'),
        ('SHOULD', '通知与标识', '已通知客户，并说明合格品的标识和追溯方法（如首批标识、批次区分）'),
    ],
    'D4': [
        ('SHOULD', '结构化分析', '用鱼骨图 / 5Why 等结构化方法列出了多个可能原因'),
        ('SHOULD', '用数据筛选原因', '用测量数据或对比试验确认或排除各可能原因，而不是讨论决定'),
        ('MUST', '发生根因经验证', '发生根因经数据或复现试验验证，不只是推断'),
        ('SHOULD', '根因解释发生规律', '根因能解释为什么只在这些批次、时间或位置发生'),
        ('MUST', '流出原因', '说明了为什么现有检验/控制没有发现该缺陷（流出点），并经验证'),
    ],
    'D5': [
        ('MUST', '措施针对已验证根因', '针对发生根因和流出原因分别有永久措施，而不只是"加强检验""加强培训"'),
        ('SHOULD', '考虑多个方案', '比较过不同方案并说明选择理由'),
        ('MUST', '风险评估（PFMEA）', '对所选措施做了风险评估，PFMEA 已更新'),
        ('MUST', '验证计划', '有试产/验证计划，并有明确的成功判定标准'),
        ('SHOULD', '副作用评估', '评估了措施对其他特性、产能或成本的影响'),
    ],
    'D6': [
        ('SHOULD', '按计划实施', '措施已实施，有责任人和完成日期'),
        ('MUST', '改善前后对比数据', '有改善前后的对比数据，样本量足以说明问题（最好有统计检验）'),
        ('MUST', '关键特性能力', '措施所控制的关键特性有过程能力数据（Cpk/Ppk）且达到要求；'
                             '不可计量的特性用足够样本量的零缺陷验证代替'),
        ('SHOULD', '围堵撤除条件', '说明了围堵措施在什么时间、什么条件下撤除'),
        ('SHOULD', '监控期无副作用', '监控期内没有出现新的问题'),
    ],
    'D7': [
        ('MUST', '控制计划更新且给出内容', '控制计划 / PFMEA 更新后的具体内容（特性、方法、频次、反应计划）已给出，'
                                   '而不只是写"已更新"'),
        ('MUST', '监控已运行', '新的监控/检验已在运行，有记录或数据'),
        ('SHOULD', '作业文件更新', '作业指导书、检验规范等已更新，给出文件号和版本'),
        ('SHOULD', '防错', '尽可能采用防错（Poka-Yoke），而不是依赖人工检查'),
        ('SHOULD', '横向展开', '已横向展开到类似产品、模具或工序'),
        ('SHOULD', '培训', '相关人员已培训，有培训记录'),
    ],
    'D8': [
        ('MUST', '效果经独立验证', '效果由供应商团队以外的人或数据确认（客户、SQE、后续批次或现场数据）'),
        ('MUST', '经验教训', '记录了经验教训，以及如何用于其他产品或工序'),
        ('SHOULD', '正式关闭', '在效果验证之后，由组长以外的人员签批关闭'),
    ],
}

RED_FLAGS = {
    'D2': ['问题描述里直接写了原因或措施', '报告内数量、批次、序列号或日期前后不一致'],
    'D3': ['围堵只覆盖已知不良批次，没有扩展到同模具/同工艺的产品', '没有提到在途品和客户端库存',
           '用"加强检验""持续监控"代替具体的围堵动作'],
    'D4': ['根因写成"员工疏忽""操作不当"等人为因素，没有继续追问为什么会发生',
           '只有发生原因，没有流出原因', '"根因"其实是现象描述', '根因验证只靠经验判断，没有数据或试验'],
    'D5': ['措施只是加强培训或增加检验，没有消除原因', '把 D3 的围堵措施直接当作永久措施',
           '措施完成日期早于根因确认日期'],
    'D6': ['只用很小的样本或一批数据就宣布有效', '没有改善前后的对比'],
    'D7': ['只写"已更新控制计划"，不给具体内容', '没有横向展开到类似产品'],
    'D8': ['由供应商自己宣布关闭，没有客户或独立数据确认'],
}

# 可带入我方案例的关键信息所属阶段
KEY_INFO_PHASES = ['D2', 'D3', 'D4', 'D5', 'D6', 'D7']

STATUSES = ('ok', 'part', 'no')
_STATUS_ALIASES = {'满足': 'ok', '符合': 'ok', 'met': 'ok', 'yes': 'ok',
                   '部分满足': 'part', '部分': 'part', 'partial': 'part', 'partly': 'part',
                   '不满足': 'no', '未满足': 'no', '未找到': 'no', 'not met': 'no'}

FACT_KEYS = ('supplier', 'part', 'report_no', 'revision', 'defect',
             'feedback_date', 'reply_date', 'population_at_risk', 'lots')


def criteria_table():
    """[(phase, id, level, label, text)]，按 D1..D8 顺序。"""
    return [(ph, f'{ph}.{i}', lvl, label, text)
            for ph in PHASES for i, (lvl, label, text) in enumerate(CRITERIA[ph], 1)]


# ------------------------------------------------------------------ 文本提取

def _pdf_pages(data: bytes):
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(data))
    pages, images = [], 0
    for i, page in enumerate(reader.pages, 1):
        try:
            text = page.extract_text() or ''
        except Exception:
            text = ''
        pages.append({'n': i, 'text': text.strip()})
        try:  # 只数图片，不解码
            res = page.get('/Resources')
            res = res.get_object() if res is not None else {}
            xobj = res.get('/XObject')
            xobj = xobj.get_object() if xobj is not None else {}
            images += sum(1 for v in xobj.values() if v.get_object().get('/Subtype') == '/Image')
        except Exception:
            pass
    return pages, len(reader.pages), images


def _pptx_pages(data: bytes):
    """不依赖 python-pptx：直接读 slideN.xml 中的 <a:t> 文本。"""
    zf = zipfile.ZipFile(io.BytesIO(data))
    names = [n for n in zf.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml', n)]
    names.sort(key=lambda n: int(re.search(r'(\d+)\.xml$', n).group(1)))
    pages, images = [], 0
    for i, name in enumerate(names, 1):
        xml = zf.read(name).decode('utf-8', 'replace')
        paras = []
        for p in re.findall(r'<a:p\b.*?</a:p>', xml, flags=re.S):
            t = ''.join(re.findall(r'<a:t>([^<]*)</a:t>', p))
            if t.strip():
                paras.append(t)
        text = '\n'.join(paras)
        for a, b in (('&lt;', '<'), ('&gt;', '>'), ('&quot;', '"'), ('&apos;', "'"), ('&amp;', '&')):
            text = text.replace(a, b)
        pages.append({'n': i, 'text': text.strip()})
        images += len(re.findall(r'<p:pic\b', xml))
    return pages, len(names), images


def _docx_text(data: bytes) -> str:
    from docx import Document
    doc = Document(io.BytesIO(data))
    parts = [p.text for p in doc.paragraphs if p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells]
            if any(cells):
                parts.append(' | '.join(cells))
    return '\n'.join(parts)


def _excel_pages(data: bytes):
    import pandas as pd
    sheets = pd.read_excel(io.BytesIO(data), sheet_name=None, header=None)
    pages = []
    for i, (name, df) in enumerate(sheets.items(), 1):
        rows = [' | '.join(str(v) for v in r if str(v) != 'nan') for r in df.head(300).values.tolist()]
        pages.append({'n': i, 'text': f'[工作表 {name}]\n' + '\n'.join(r for r in rows if r.strip())})
    return pages


def read_document(data: bytes, filename: str) -> dict:
    """-> {name, type, pages:[{n,text}], page_count, chars, images}；格式不支持或解析失败抛 ValueError。"""
    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else ''
    images = 0
    try:
        if ext == 'pdf':
            pages, page_count, images = _pdf_pages(data)
        elif ext == 'pptx':
            pages, page_count, images = _pptx_pages(data)
        elif ext == 'docx':
            pages = [{'n': 1, 'text': _docx_text(data).strip()}]
            page_count = 1
        elif ext in ('xlsx', 'xls'):
            pages = _excel_pages(data)
            page_count = len(pages)
        elif ext in ('txt', 'md'):
            try:
                text = data.decode('utf-8')
            except UnicodeDecodeError:
                text = data.decode('gbk', errors='replace')
            pages, page_count = [{'n': 1, 'text': text.strip()}], 1
        else:
            raise ValueError(f'不支持的文件格式：.{ext or "?"}（支持 PDF、PPTX、DOCX、XLSX、TXT）')
    except ValueError:
        raise
    except Exception as e:
        raise ValueError(f'文件解析失败：{type(e).__name__}') from e
    pages = [p for p in pages if p['text']] or pages
    return {'name': filename, 'type': ext.upper(), 'pages': pages, 'page_count': max(page_count, 1),
            'chars': sum(len(p['text']) for p in pages), 'images': images}


def text_document(text: str) -> dict:
    """粘贴的文本当作一页。"""
    text = (text or '').strip()
    return {'name': '粘贴的文本', 'type': 'TEXT', 'pages': [{'n': 1, 'text': text}] if text else [],
            'page_count': 1, 'chars': len(text), 'images': 0}


# ------------------------------------------------------------------ 提示词

def build_prompt(doc: dict):
    lines = [
        '你是客户方的供应商质量工程师（SQE），正在评审一份供应商提交的 8D 报告。'
        '请严格按下列准则逐条判断，并提取我方需要的关键信息。'
        '只能看到报告的文字，图片没有读取——如果某内容可能在图片里，就说明"文字中未见"。',
        '',
        '规则',
        '- 逐条判断下列每个准则编号：status 取 "ok"（满足）、"part"（部分满足）或 "no"（不满足/未找到）。',
        '- "ok" 和 "part" 必须给出证据所在页码，格式如 "p.5" 或 "p.9-13"。没有页码 = 未找到。',
        '- evidence：不超过 50 字，具体（数字、人名、日期）；part/no 时说明缺什么。',
        '- ask：要求供应商补充或更正的内容，祈使句，不超过 40 字；ok 时为空字符串。',
        '- 检查报告内部一致性（数量、序列号、日期、D5 与 D7 的时间先后），矛盾之处列为红旗。',
        '- 不要编造报告中没有的内容。',
        '',
        '准则（编号 | 级别 | 准则）',
    ]
    for _ph, cid, level, _label, text in criteria_table():
        lines.append(f'{cid} | {level} | {text}')
    lines += ['', '常见问题（红旗）']
    for ph in PHASES:
        for rf in RED_FLAGS.get(ph, []):
            lines.append(f'{ph}：{rf}')
    lines += [
        '',
        '关键信息：提取 6-12 条我方 8D 应当带入的信息（失效模式、不良数量、风险范围、失效机理、根因、'
        f'验证、流出点、措施及责任人/日期），phase 取 {"/".join(KEY_INFO_PHASES)} 之一。'
        '如果重要信息报告中没有（例如流出原因），也列一条，text 写明"供应商未提供"。',
        '',
        '只返回如下 JSON 对象（键用英文，值用中文）：',
        '{"facts": {"supplier": "", "part": "", "report_no": "", "revision": "", '
        '"defect": "简述：失效模式和数量", "feedback_date": "YYYY-MM-DD", "reply_date": "YYYY-MM-DD", '
        '"population_at_risk": "", "lots": ""},',
        ' "summary": "一句话：这份报告的主要不足",',
        ' "criteria": {"D1.1": {"status": "ok|part|no", "evidence": "", "pages": "p.1", "ask": ""}, ...},',
        ' "red_flags": [{"phase": "D3", "text": "", "pages": "p.5"}],',
        ' "key_info": [{"phase": "D4", "label": "", "text": "", "pages": "p.4"}]}',
    ]
    system = '\n'.join(lines)

    body, used = [], 0
    for p in doc['pages']:
        chunk = f'--- Page {p["n"]} ---\n{p["text"]}'
        if used + len(chunk) > MAX_PROMPT_CHARS:
            body.append('[……其余页面已截断……]')
            break
        body.append(chunk)
        used += len(chunk)
    user = (f'供应商 8D 报告：{doc["name"]}（共 {doc["page_count"]} 页，{doc["images"]} 张图片未读取）\n\n'
            + '\n\n'.join(body))
    return system, user


# ------------------------------------------------------------------ 评分

_PAGE_RE = re.compile(r'\d+')


def _pages_ok(pages: str, page_count: int) -> bool:
    nums = [int(n) for n in _PAGE_RE.findall(pages or '')]
    return bool(nums) and all(1 <= n <= max(page_count, 1) for n in nums)


def _parse_date(s: str) -> Optional[_dt.date]:
    m = re.search(r'(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})', s or '')
    if not m:
        return None
    try:
        return _dt.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    except ValueError:
        return None


def _s(v, limit=600) -> str:
    return str(v or '').strip()[:limit]


def _status(v) -> str:
    st = str(v or 'no').strip().lower()
    st = _STATUS_ALIASES.get(st, st)
    return st if st in STATUSES else 'no'


def finalise(raw: dict, doc: dict) -> dict:
    """把模型的逐条结论变成页面结果。所有可计数的内容都在这里、从评分卡同一份列表算出。"""
    raw = raw if isinstance(raw, dict) else {}
    found = raw.get('criteria') if isinstance(raw.get('criteria'), dict) else {}
    page_count = doc.get('page_count') or len(doc.get('pages') or []) or 1

    phases, asks = [], []
    for ph in PHASES:
        crits = []
        for _ph, cid, level, label, _text in criteria_table():
            if _ph != ph:
                continue
            f = found.get(cid) if isinstance(found.get(cid), dict) else {}
            st = _status(f.get('status'))
            ev, pg, ask = _s(f.get('evidence')), _s(f.get('pages'), 40), _s(f.get('ask'), 400)
            if st in ('ok', 'part') and not _pages_ok(pg, page_count):
                st = 'no'
                ev = (ev + ' ' if ev else '') + '（未给出有效页码，按"未找到"处理）'
                pg = ''
            if not f:
                ev = '评审结果中缺少该项'
            item = {'id': cid, 'level': level, 'label': label, 'status': st,
                    'evidence': ev, 'pages': pg, 'ask': ask if st != 'ok' else ''}
            if item['ask']:
                asks.append({'phase': ph, 'id': cid, 'label': label, 'ask': item['ask']})
            crits.append(item)
        must = [c for c in crits if c['level'] == 'MUST']
        if any(c['status'] == 'no' for c in must):
            colour = 'no'
        elif any(c['status'] == 'part' for c in must):
            colour = 'part'
        else:
            colour = 'ok'
        flags = [{'text': _s(r.get('text'), 400), 'pages': _s(r.get('pages'), 40)}
                 for r in (raw.get('red_flags') or [])
                 if isinstance(r, dict) and str(r.get('phase', '')).upper() == ph and r.get('text')]
        phases.append({
            'phase': ph, 'name': PHASE_NAMES[ph], 'status': colour,
            'met': sum(c['status'] == 'ok' for c in crits), 'applicable': len(crits),
            'must_open': sum(c['status'] != 'ok' for c in must),
            'criteria': crits, 'red_flags': flags,
        })

    allc = [c for p in phases for c in p['criteria']]
    must = [c for c in allc if c['level'] == 'MUST']
    should = [c for c in allc if c['level'] == 'SHOULD']
    counts = {
        'must_total': len(must), 'must_met': sum(c['status'] == 'ok' for c in must),
        'must_no': sum(c['status'] == 'no' for c in must),
        'must_part': sum(c['status'] == 'part' for c in must),
        'should_total': len(should), 'should_met': sum(c['status'] == 'ok' for c in should),
    }

    no_phases = [p['phase'] for p in phases if p['status'] == 'no']
    should_open = counts['should_total'] - counts['should_met']
    if counts['must_no']:
        code, label = 'RETURN', '退回供应商'
        why = f'{counts["must_no"]} 项 MUST 未满足，涉及 {"、".join(no_phases)}。'
    elif counts['must_part'] or should_open:
        code, label = 'CONDITIONAL', '有条件接受'
        why = f'所有 MUST 至少部分满足；{counts["must_part"]} 项 MUST 部分满足，{should_open} 项 SHOULD 未闭环。'
    else:
        code, label = 'ACCEPT', '接受'
        why = '所有准则均已满足。'

    fr = raw.get('facts') if isinstance(raw.get('facts'), dict) else {}
    facts = {k: _s(fr.get(k), 200) for k in FACT_KEYS}
    d1, d2 = _parse_date(facts['feedback_date']), _parse_date(facts['reply_date'])
    facts['response_days'] = (d2 - d1).days if d1 and d2 and d2 >= d1 else None

    keys = []
    for n, k in enumerate(raw.get('key_info') or [], 1):
        if not isinstance(k, dict) or not k.get('text'):
            continue
        ph = str(k.get('phase', '')).upper()
        if ph not in KEY_INFO_PHASES:
            continue
        keys.append({'id': f'k{n}', 'phase': ph, 'label': _s(k.get('label'), 80),
                     'text': _s(k.get('text'), 600), 'pages': _s(k.get('pages'), 40)})

    return {
        'file': {'name': doc['name'], 'type': doc.get('type', ''), 'pages': page_count,
                 'chars': doc.get('chars', 0), 'images': doc.get('images', 0)},
        'facts': facts, 'summary': _s(raw.get('summary'), 400),
        'verdict': {'code': code, 'label': label, 'why': why},
        'counts': counts, 'phases': phases, 'asks': asks,
        'letter': request_letter(facts, asks),
        'key_info': keys, 'pages': doc.get('pages', []),
    }


def request_letter(facts: dict, asks: list) -> str:
    report = ' '.join(x for x in (facts.get('report_no'), facts.get('revision')) if x)
    part = facts.get('part') or ''
    head = [f'主题：8D 报告 {report}（{part}）需补充内容'.replace('（）', '').replace('  ', ' '), '',
            f'{facts.get("supplier") or "供应商"}质量团队：', '',
            f'我们已评审贵司 8D 报告 {report}。接受之前，请补充或更正以下内容：'.replace('  ', ' '), '']
    tail = ['', '请提交修订版报告，并标明修改之处。', '', '此致']
    body, n, last = [], 0, None
    for a in asks:
        if a['phase'] != last:
            if last:
                body.append('')
            body.append(f'{a["phase"]} {PHASE_NAMES[a["phase"]]}')
            last = a['phase']
        n += 1
        body.append(f'  {n}. {a["ask"]}')
    if not asks:
        body = ['（无）']
    return '\n'.join(head + body + tail)

"""
供应商 8D 审核 —— 规则单元测试（纯 Python，不需要服务、不调用大模型）。

运行：cd backend && python ../tests/test_supplier8d_rules.py
覆盖：准则数量、结论规则、阶段颜色、页码校验、关键信息过滤、示例数据、PPTX/TXT 提取、
      以及（如传入 --api URL）/demo 接口与未登录拦截。
"""
import io
import json
import os
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'backend'))
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

from app.services import supplier8d as s8d  # noqa: E402

PASS = FAIL = 0


def check(name, cond, detail=''):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f'  ✓ {name}')
    else:
        FAIL += 1
        print(f'  ✗ {name}  {detail}')


DOC2 = {'name': 't.pdf', 'pages': [{'n': 1, 'text': 'a'}, {'n': 2, 'text': 'b'}], 'page_count': 2}


def all_ok():
    return {'criteria': {cid: {'status': 'ok', 'evidence': 'e', 'pages': 'p.1'}
                         for _ph, cid, *_ in s8d.criteria_table()}}


def first(level):
    return next(cid for _ph, cid, lvl, *_ in s8d.criteria_table() if lvl == level)


print('准则表')
rows = s8d.criteria_table()
check('共 36 条准则', len(rows) == 36, len(rows))
check('18 条 MUST', sum(r[2] == 'MUST' for r in rows) == 18)
check('18 条 SHOULD', sum(r[2] == 'SHOULD' for r in rows) == 18)
check('每个阶段至少 1 条 MUST', all(any(r[0] == ph and r[2] == 'MUST' for r in rows) for ph in s8d.PHASES))
check('编号唯一', len({r[1] for r in rows}) == 36)

print('结论规则')
r = s8d.finalise(all_ok(), DOC2)
check('全部满足 → ACCEPT', r['verdict']['code'] == 'ACCEPT', r['verdict'])
check('计数 MUST 18/18', r['counts']['must_met'] == 18 and r['counts']['must_total'] == 18)
check('无要求时要求函为（无）', '（无）' in r['letter'] and not r['asks'])

raw = all_ok()
sid = first('SHOULD')
raw['criteria'][sid] = {'status': 'no', 'evidence': 'x', 'pages': '', 'ask': '请补充X'}
r = s8d.finalise(raw, DOC2)
check('一条 SHOULD 不满足 → CONDITIONAL', r['verdict']['code'] == 'CONDITIONAL', r['verdict'])
check('SHOULD 不改变阶段颜色', next(p for p in r['phases'] if p['phase'] == sid[:2])['status'] == 'ok')
check('要求进入要求函', len(r['asks']) == 1 and '请补充X' in r['letter'])

raw = all_ok()
mid = first('MUST')
raw['criteria'][mid] = {'status': 'part', 'evidence': 'x', 'pages': 'p.2', 'ask': 'y'}
r = s8d.finalise(raw, DOC2)
check('一条 MUST 部分满足 → CONDITIONAL', r['verdict']['code'] == 'CONDITIONAL')
check('该阶段颜色为 part', r['phases'][0]['status'] == 'part')

raw = all_ok()
raw['criteria'][mid] = {'status': 'ok', 'evidence': 'x', 'pages': ''}
r = s8d.finalise(raw, DOC2)
check('ok 但无页码 → no → RETURN', r['verdict']['code'] == 'RETURN' and r['phases'][0]['status'] == 'no')

raw = all_ok()
raw['criteria'][mid] = {'status': 'ok', 'evidence': 'x', 'pages': 'p.9'}
r = s8d.finalise(raw, DOC2)
check('页码超出文档页数 → no', r['phases'][0]['criteria'][0]['status'] == 'no')

raw = all_ok()
del raw['criteria'][mid]
r = s8d.finalise(raw, DOC2)
check('模型漏判的准则 → no', r['phases'][0]['criteria'][0]['status'] == 'no'
      and '缺少' in r['phases'][0]['criteria'][0]['evidence'])

raw = all_ok()
raw['criteria'][mid] = {'status': '部分满足', 'evidence': 'x', 'pages': 'p.1', 'ask': 'y'}
r = s8d.finalise(raw, DOC2)
check('中文状态"部分满足"识别为 part', r['phases'][0]['criteria'][0]['status'] == 'part')

r = s8d.finalise({'criteria': 'garbage', 'facts': [], 'key_info': 'x'}, DOC2)
check('畸形输入不报错，全部按 no 处理', r['verdict']['code'] == 'RETURN' and r['counts']['must_no'] == 18)

print('事实与关键信息')
raw = all_ok()
raw['facts'] = {'feedback_date': '2026年9月3日', 'reply_date': '2026/10/28'}
raw['key_info'] = [{'phase': 'D4', 'label': 'l', 'text': 't'}, {'phase': 'D9', 'text': 't'},
                   {'phase': 'D3', 'text': ''}, 'junk']
r = s8d.finalise(raw, DOC2)
check('响应天数按两种日期格式算出 55 天', r['facts']['response_days'] == 55, r['facts'])
check('关键信息过滤非法阶段/空文本', [k['phase'] for k in r['key_info']] == ['D4'], r['key_info'])

print('示例数据')
with open(os.path.join(HERE, '..', 'backend', 'app', 'services', 'supplier8d_demo.json'), encoding='utf-8') as fh:
    demo = json.load(fh)
ids = {cid for _ph, cid, *_ in rows}
check('示例覆盖且只覆盖全部 36 条', set(demo['review']['criteria']) == ids,
      ids ^ set(demo['review']['criteria']))
r = s8d.finalise(demo['review'], demo['doc'])
check('示例结论 RETURN', r['verdict']['code'] == 'RETURN')
check('示例 MUST 7/18、SHOULD 8/18', (r['counts']['must_met'], r['counts']['should_met']) == (7, 8), r['counts'])
check('示例响应 55 天', r['facts']['response_days'] == 55)
check('示例阶段颜色', [p['status'] for p in r['phases']] == ['ok', 'part', 'part', 'no', 'no', 'no', 'part', 'no'],
      [p['status'] for p in r['phases']])
check('示例 21 条要求', len(r['asks']) == 21, len(r['asks']))
check('示例中 ok/part 都有有效页码', all(c['pages'] for p in r['phases'] for c in p['criteria']
                                    if c['status'] in ('ok', 'part')))

print('文本提取')
buf = io.BytesIO()
with zipfile.ZipFile(buf, 'w') as z:
    for n, t in ((2, 'D4 根因 &amp; 验证'), (1, 'D1 团队'), (10, '第十页')):
        z.writestr(f'ppt/slides/slide{n}.xml',
                   f'<p:sld><a:p><a:r><a:t>{t}</a:t></a:r></a:p><p:pic/></p:sld>')
d = s8d.read_document(buf.getvalue(), 'x.pptx')
check('PPTX 按幻灯片编号排序', [p['text'] for p in d['pages']] == ['D1 团队', 'D4 根因 & 验证', '第十页'],
      d['pages'])
check('PPTX 图片计数', d['images'] == 3)
d = s8d.read_document('中文报告'.encode('gbk'), 'x.txt')
check('TXT GBK 回退', d['pages'][0]['text'] == '中文报告')
try:
    s8d.read_document(b'x', 'x.exe')
    check('不支持的格式抛 ValueError', False)
except ValueError:
    check('不支持的格式抛 ValueError', True)
sys_p, user_p = s8d.build_prompt(s8d.text_document('甲' * 300))
check('提示词包含全部准则编号', all(cid in sys_p for cid in ids))

if '--api' in sys.argv:
    import requests
    base = sys.argv[sys.argv.index('--api') + 1].rstrip('/')
    print(f'接口 {base}')
    resp = requests.get(f'{base}/api/v1/ai/supplier-8d/demo', timeout=20)
    check('/demo 200 且 RETURN', resp.status_code == 200 and resp.json()['verdict']['code'] == 'RETURN',
          resp.status_code)
    resp = requests.post(f'{base}/api/v1/ai/supplier-8d/review', data={'text': 'x' * 300}, timeout=20)
    check('/review 未登录 → 401', resp.status_code == 401, resp.status_code)

print(f'\n{PASS} 通过 / {FAIL} 失败')
sys.exit(1 if FAIL else 0)

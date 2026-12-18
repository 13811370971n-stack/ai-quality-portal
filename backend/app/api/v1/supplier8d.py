"""
供应商 8D 审核 API —— /api/v1/ai/supplier-8d/*

  POST /review   multipart: file（PDF/PPTX/DOCX/XLSX/TXT）或 text（粘贴文本）；需要登录
  GET  /demo     预先算好的示例评审（虚构供应商），不调用大模型

逻辑见 app/services/supplier8d.py。
"""
import json
import logging
import os
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import JSONResponse

from app.core.security import require_user
from app.services import supplier8d as s8d
from app.services.deepseek import call_deepseek_json

logger = logging.getLogger(__name__)
router = APIRouter()

DEMO_FILE = os.path.join(os.path.dirname(s8d.__file__), 'supplier8d_demo.json')
LLM_TIMEOUT = 240.0  # nginx /api/ proxy_read_timeout 为 300s


def _err(status: int, msg: str, **extra) -> JSONResponse:
    return JSONResponse(status_code=status, content={'error': msg, **extra})


async def _call_model(system: str, user: str) -> dict:
    kwargs = dict(temperature=0.2, max_tokens=8000, timeout=LLM_TIMEOUT)
    result = await call_deepseek_json(system, user, **kwargs)
    if not result.get('success') or not isinstance(result.get('data'), dict):
        logger.warning('supplier8d: first call failed (%s), retrying once', result.get('error'))
        result = await call_deepseek_json(
            system + '\n\n只返回 JSON 对象，不要任何 JSON 以外的文字。', user, **kwargs)
    if not result.get('success') or not isinstance(result.get('data'), dict):
        raise RuntimeError(result.get('error') or 'AI 未返回可解析的评审结果')
    return result['data']


@router.post('/review')
async def review(
    file: Optional[UploadFile] = File(None),
    text: str = Form(''),
    user=Depends(require_user),
):
    if file is not None and file.filename:
        data = await file.read()
        if len(data) > s8d.MAX_FILE_BYTES:
            return _err(413, '文件超过 25 MB')
        try:
            doc = s8d.read_document(data, file.filename)
        except ValueError as e:
            return _err(400, str(e))
    elif text.strip():
        doc = s8d.text_document(text)
    else:
        return _err(400, '请上传文件或粘贴报告文本')

    if doc['chars'] < s8d.MIN_TEXT_CHARS:
        return _err(422, '几乎没有读到文字（扫描件或图片中的文字暂不支持读取）。',
                    file={'name': doc['name'], 'pages': doc['page_count'],
                          'chars': doc['chars'], 'images': doc['images']})

    system, user_msg = s8d.build_prompt(doc)
    try:
        raw = await _call_model(system, user_msg)
    except RuntimeError as e:
        return _err(502, f'AI 评审失败：{e}', retryable=True)

    result = s8d.finalise(raw, doc)
    result['source'] = 'deepseek'
    logger.info('supplier8d: user=%s file=%s verdict=%s', getattr(user, 'id', '?'),
                doc['name'], result['verdict']['code'])
    return result


@router.get('/demo')
async def demo():
    try:
        with open(DEMO_FILE, encoding='utf-8') as fh:
            d = json.load(fh)
    except OSError:
        return _err(404, '示例数据缺失')
    doc = d['doc']
    doc['chars'] = sum(len(p['text']) for p in doc['pages'])
    result = s8d.finalise(d['review'], doc)
    result['source'] = 'demo'
    return result

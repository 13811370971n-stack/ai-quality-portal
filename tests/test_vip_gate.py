"""
VIP 门禁回归测试：MBB 学习（/learn/mbb + /mbb/*.json）与题库（/bank/）仅对 VIP 开放。

在服务器上运行（会临时注册一个测试用户，结束时从数据库删除）：
  cd /root/Projects/ai-quality-portal/backend && venv/bin/python ../tests/test_vip_gate.py [https://aidmaic.top]
"""
import os
import sqlite3
import sys
import time
from datetime import datetime, timedelta

import requests

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'https://aidmaic.top').rstrip('/')
API = BASE + '/api/v1'
DB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'backend', 'data', 'portal.db')
MBB_JSON = '/mbb/plan.json'
PASS = FAIL = 0


def check(name, cond, detail=''):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f'  ✓ {name}')
    else:
        FAIL += 1
        print(f'  ✗ {name}  {detail}')


def get(s, path, **kw):
    return s.get(BASE + path, allow_redirects=False, timeout=20, **kw)


def sql(q, args=()):
    c = sqlite3.connect(DB)
    try:
        cur = c.execute(q, args)
        c.commit()
        return cur.fetchall()
    finally:
        c.close()


print(f'目标 {BASE}')
anon = requests.Session()
print('未登录')
r = get(anon, '/bank/')
check('/bank/ → 302 到 /vip?next=/bank/', r.status_code == 302 and r.headers.get('Location', '').endswith('/vip?next=/bank/'),
      (r.status_code, r.headers.get('Location')))
r = get(anon, '/bank/?go=1&ch=3')
check('深链接保留查询串', r.headers.get('Location', '').endswith('/vip?next=/bank/?go=1&ch=3'), r.headers.get('Location'))
r = get(anon, '/bank/data/questions.js')
check('题库数据 questions.js 被拦截', r.status_code == 302, r.status_code)
check('/bank/api/state → 401', get(anon, '/bank/api/state').status_code == 401)
check(f'{MBB_JSON} → 401', get(anon, MBB_JSON).status_code == 401)
check('/api/v1/auth/vip-check → 401', get(anon, '/api/v1/auth/vip-check').status_code == 401)
for p in ('/learn/mbb', '/vip', '/pricing', '/tools', '/'):
    check(f'页面 {p} 200', get(anon, p).status_code == 200)

print('普通用户（非 VIP）')
email = f'vipgate-test-{int(time.time())}@example.com'
user = requests.Session()
r = user.post(API + '/auth/register', json={'email': email, 'password': 'Test-12345'}, timeout=20)
check('注册成功', r.status_code == 200, r.text[:200])
tok = r.json().get('access_token', '')
sc = r.headers.get('Set-Cookie', '')
check('注册响应写入会话 cookie（HttpOnly）', 'aiqp_session=' in sc and 'httponly' in sc.lower(), sc)
if BASE.startswith('https'):
    check('cookie 带 Secure', 'secure' in sc.lower(), sc)
uid = sql('select id from users where email=?', (email,))[0][0]
try:
    r = get(user, '/bank/')
    check('/bank/ → 302（非 VIP）', r.status_code == 302 and '/vip?next=' in r.headers.get('Location', ''))
    check(f'{MBB_JSON} → 403', get(user, MBB_JSON).status_code == 403)
    check('/bank/api/state（Bearer）→ 403', get(requests.Session(), '/bank/api/state',
                                               headers={'Authorization': 'Bearer ' + tok}).status_code == 403)
    me = user.get(API + '/auth/me', headers={'Authorization': 'Bearer ' + tok}, timeout=20)
    check('/auth/me 返回 role=user 并刷新 cookie', me.json().get('role') == 'user' and 'aiqp_session=' in me.headers.get('Set-Cookie', ''))

    print('同一用户升为 VIP（数据库改角色，JWT 不变）')
    sql("update users set role='vip' where id=?", (uid,))
    check(f'{MBB_JSON} → 200（角色以数据库为准）', get(user, MBB_JSON).status_code == 200)
    r = get(user, '/bank/')
    check('/bank/ → 200 且是题库页面', r.status_code == 200 and '<html' in r.text.lower(), r.status_code)
    check('/bank/data/questions.js → 200', get(user, '/bank/data/questions.js').status_code == 200)
    check('/bank/api/state（Bearer）→ 非 401/403', get(requests.Session(), '/bank/api/state',
                                                   headers={'Authorization': 'Bearer ' + tok}).status_code not in (401, 403))

    print('订阅到期')
    cols = sql('pragma table_info(subscriptions)')
    past = (datetime.utcnow() - timedelta(days=1)).strftime('%Y-%m-%d %H:%M:%S')
    vals = {}
    for _cid, name, ctype, notnull, default, pk in cols:
        if pk:
            continue
        if name == 'user_id':
            vals[name] = uid
        elif name == 'status':
            vals[name] = 'active'
        elif name == 'expires_at':
            vals[name] = past
        elif name == 'plan_id':
            vals[name] = 'pro'
        elif name == 'billing_cycle':
            vals[name] = 'monthly'
        elif notnull and default is None:
            t = (ctype or '').upper()
            vals[name] = 0 if ('INT' in t or 'BOOL' in t or 'NUM' in t or 'REAL' in t or 'FLOAT' in t) else (
                past if ('DATE' in t or 'TIME' in t) else '')
    sql(f'insert into subscriptions ({",".join(vals)}) values ({",".join("?" * len(vals))})', tuple(vals.values()))
    check(f'到期后 {MBB_JSON} → 403', get(user, MBB_JSON).status_code == 403)
    check('到期后角色被降为 user', sql('select role from users where id=?', (uid,))[0][0] == 'user')

    print('退出')
    r = user.post(API + '/auth/logout', timeout=20)
    check('logout 清除 cookie', r.status_code == 200 and 'aiqp_session=' in r.headers.get('Set-Cookie', '')
          and ('max-age=0' in r.headers.get('Set-Cookie', '').lower() or '1970' in r.headers.get('Set-Cookie', '')),
          r.headers.get('Set-Cookie'))
    check(f'退出后 {MBB_JSON} → 401', get(user, MBB_JSON).status_code == 401)
finally:
    sql('delete from subscriptions where user_id=?', (uid,))
    sql('delete from users where id=?', (uid,))
    bank_db = '/root/Projects/mbb-study/data/app.db'
    try:
        b = sqlite3.connect(bank_db)
        ids = [r[0] for r in b.execute('select id from users where portal_uid=?', (uid,))]
        for bid in ids:
            b.execute('delete from tokens where user_id=?', (bid,))
            b.execute('delete from states where user_id=?', (bid,))
            b.execute('delete from users where id=?', (bid,))
        b.commit()
        b.close()
    except Exception as e:  # 清理题库绑定失败不影响结论
        print(f'  ! 题库绑定清理失败：{e}')
    print(f'  （已删除测试用户 {email} 及其题库绑定）')

print(f'\n{PASS} 通过 / {FAIL} 失败')
sys.exit(1 if FAIL else 0)

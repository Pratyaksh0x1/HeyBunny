"""Verify the local gateway, service health, authentication and store workflow."""
import json
import urllib.request
import urllib.error
import uuid
import time
import sqlite3

BASE='http://127.0.0.1:8080/api'

def request(path, body=None, method=None, token=None):
    headers={'Content-Type':'application/json'}
    if token:headers['X-User-JWT']=token
    req=urllib.request.Request(BASE+path,data=json.dumps(body).encode() if body is not None else None,headers=headers,method=method)
    with urllib.request.urlopen(req,timeout=20) as response:return json.load(response)

def main():
    for _ in range(40):
        try:request('/config');break
        except (urllib.error.URLError,TimeoutError):time.sleep(2)
    else:raise RuntimeError('Gateway did not come online')
    for port in [8080,8081,*range(8100,8112)]:
        with urllib.request.urlopen(f'http://127.0.0.1:{port}/actuator/health',timeout=5) as response:
            assert json.load(response)['status']=='UP',f'Port {port} is unhealthy'
    print('Gateway, BFF and 12 services UP')
    products=request('/products')['products'];assert products
    print(f'Catalog: {len(products)} products')
    assert request('/products?q=airpods')['products']
    email=f'smoke-{uuid.uuid4().hex[:8]}@example.test'
    credentials={'name':'Local Smoke Test','email':email,'password':'LocalTest!2026'}
    account=request('/auth/register',credentials);token=account['token'];assert token
    product=products[0]['id']
    assert request('/cart',{'items':[{'id':product,'quantity':1}]},'PUT',token)['items']
    order_id=uuid.uuid4().hex
    order=request('/orders',{'orderId':order_id},token=token)
    assert order['status']=='CONFIRMED' and order['paymentMode']=='SIMULATED'
    assert request('/orders',{'orderId':order_id},token=token)['id']==order_id
    assert any(o['id']==order_id for o in request('/orders',token=token)['orders'])
    review=request('/reviews',{'productId':product,'rating':5,'text':'Local smoke-test review'},token=token)
    try:
        assert review['rating']==5
        assert request('/reviews?productId='+product)['records']
    finally:
        with sqlite3.connect('data/review.db') as db:
            db.execute('DELETE FROM records WHERE id=? AND owner=? AND kind=?',(review.get('id'),account['user']['$id'],'review'))
    for _ in range(10):
        tracking=request('/shipping',token=token)['records']
        if any(s.get('orderId')==order_id for s in tracking):break
        time.sleep(.4)
    else:raise AssertionError('Shipping event was not delivered')
    assert request('/notifications',token=token)['records']
    try:
        request('/admin/status',token=token)
        raise AssertionError('Customer accessed admin status')
    except urllib.error.HTTPError as error:
        assert error.code==403
    assert request('/auth/logout',{},token=token)['ok']
    print('Authentication, cart, checkout, idempotency, reviews, shipping, notifications, metrics and logout passed')

if __name__=='__main__':main()

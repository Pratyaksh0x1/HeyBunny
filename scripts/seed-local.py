"""Create a local catalog from the public DummyJSON sample data."""
import json
import pathlib
import sqlite3
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT=pathlib.Path(__file__).resolve().parents[1]
DATA=ROOT/'data'
IMAGES=ROOT/'frontend'/'public'/'products'
SOURCE='https://raw.githubusercontent.com/Ovi/DummyJSON/master/database/products.json'
WANTED={'mobile-accessories':['airpods max','magsafe','iphone charger','beats'], 'smartphones':['iphone 15','iphone 13','samsung galaxy'], 'laptops':['macbook','zenbook','matebook'], 'tablets':['ipad'], 'mens-watches':['apple watch','longines','rolex'],'home-decoration':['table lamp','decoration swing'],'womens-bags':['bag','handbag'],'mens-shirts':['shirt'],'fragrances':['perfume','chanel','dior'],'beauty':['lipstick','mascara'],'sports-accessories':['basketball','tennis','yoga'],'sunglasses':['sunglasses'],'furniture':['chair','sofa']}

def download(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=20) as response:
        return response.read()

def product_media(product):
    key='product-'+str(product['id']);thumbnail=IMAGES/(key+'.webp')
    if not thumbnail.exists():thumbnail.write_bytes(download(product['thumbnail']))
    gallery=[]
    for index,url in enumerate(product.get('images',[])[:3],1):
        path=IMAGES/(key+'-view-'+str(index)+'.webp')
        try:
            if not path.exists():path.write_bytes(download(url))
            gallery.append('/products/'+path.name)
        except Exception as error:
            print('Could not download product view:',product['title'],index,type(error).__name__,flush=True)
    return product,thumbnail,gallery or ['/products/'+thumbnail.name]

def main():
    DATA.mkdir(exist_ok=True);IMAGES.mkdir(parents=True,exist_ok=True)
    products=json.loads(download(SOURCE))
    selected=[]
    for category,terms in WANTED.items():
        items=[p for p in products if p['category']==category]
        found=[p for p in items if any(term in p['title'].lower() for term in terms)][:4]
        selected.extend(found or items[:2])
    with ThreadPoolExecutor(max_workers=6) as executor:
        media=list(executor.map(product_media,selected))
    with sqlite3.connect(DATA/'catalog.db') as db,sqlite3.connect(DATA/'inventory.db') as inventory:
        db.execute('CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL)')
        inventory.execute('CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL)')
        for product,path,gallery in media:
            key='product-'+str(product['id'])
            existing=db.execute('SELECT payload FROM records WHERE id=? AND kind=?',(key,'product')).fetchone()
            if existing:
                payload=json.loads(existing[0]);payload['gallery']=gallery
                db.execute('UPDATE records SET payload=? WHERE id=? AND kind=?',(json.dumps(payload),key,'product'))
            else:
                payload={'title':product['title'],'description':product['description'],'category':product['category'],'price':round(product['price']*85),'rating':product['rating'],'stock':product['stock'],'image':'/products/'+path.name,'gallery':gallery,'source':'DummyJSON sample catalog'}
                db.execute('INSERT INTO records VALUES(?,?,?,?)',(key,'system','product',json.dumps(payload)))
            inventory.execute('INSERT OR IGNORE INTO records VALUES(?,?,?,?)',(key,'system','stock',json.dumps({'quantity':product['stock']})))
            print('Seeded',product['title'],flush=True)
    print('Products seeded:',len(selected),flush=True)

if __name__=='__main__':main()

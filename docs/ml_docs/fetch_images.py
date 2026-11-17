import urllib.request
import re

def check_url(url, label):
    print(f"=== Checking {label} ===")
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            html = resp.read().decode('utf-8', errors='ignore')
            imgs = re.findall(r'<img[^>]+src=["\'](.*?)["\']', html)
            print(f"Total img tags: {len(imgs)}")
            for img in imgs[:10]:
                print("  ", img)
    except Exception as e:
        print("Error:", e)

check_url('https://marketplace.visualstudio.com/items?itemName=NimitAryan.neuron-spatial-map', 'VS Code Marketplace')
check_url('https://neuron-website-ruby.vercel.app/', 'Neuron Website')

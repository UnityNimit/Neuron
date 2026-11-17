import os

search_dirs = [
    r'c:\Users\unity\OneDrive\Desktop\sem 5',
    r'c:\Users\unity\Downloads',
    r'c:\Users\unity\OneDrive\Desktop',
]

terms = ['Precision@8', '0.465', 'Median Distance', 'Avg. Precision (Smell)', 'Local Outlier Factor']

for d in search_dirs:
    if not os.path.exists(d):
        continue
    print(f"Scanning {d}...")
    for root, dirs, files in os.walk(d):
        dirs[:] = [sub for sub in dirs if sub not in ['node_modules', '.git', 'venv', '.venv']]
        for f in files:
            if f.endswith(('.txt', '.md', '.py', '.ipynb', '.docx', '.pptx', '.pdf', '.json', '.csv')):
                full = os.path.join(root, f)
                try:
                    with open(full, 'r', encoding='utf-8', errors='ignore') as fp:
                        txt = fp.read()
                        if 'Precision@8' in txt or '0.465' in txt or 'Median Distance' in txt:
                            print(f'Match in: {full}')
                except Exception:
                    pass

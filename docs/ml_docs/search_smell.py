import os

search_terms = ['Precision@8', 'Avg. Precision', 'Elliptic Envelope', 'Median Distance', '0.465', '0.413']

for root, dirs, files in os.walk('.'):
    if any(k in root for k in ['node_modules', '.git', 'venv']):
        continue
    for f in files:
        if f.endswith(('.md', '.py', '.ipynb', '.json', '.txt', '.docx', '.csv', '.pptx')):
            full = os.path.join(root, f)
            try:
                with open(full, 'r', encoding='utf-8', errors='ignore') as fp:
                    content = fp.read()
                    for term in search_terms:
                        if term.lower() in content.lower():
                            print(f'Found "{term}" in: {full}')
                            break
            except Exception as e:
                pass

import os

skip_dirs = {'venv', '.venv', 'node_modules', 'dist', 'build', '.next', '.git', '__pycache__'}

def search_text():
    for root, dirs, files in os.walk(r'c:\Users\unity\OneDrive\Desktop\sem 5'):
        dirs[:] = [d for d in dirs if d not in skip_dirs]
        for f in files:
            if f.endswith(('.py', '.ipynb', '.md', '.txt', '.json', '.docx', '.csv')):
                full_path = os.path.join(root, f)
                try:
                    with open(full_path, 'r', encoding='utf-8', errors='ignore') as fp:
                        content = fp.read()
                        if '0.465' in content or 'Precision@8' in content or 'IF + LOF' in content:
                            print(f"FOUND in: {full_path}")
                except Exception as e:
                    pass

search_text()
print("Done searching sem 5!")

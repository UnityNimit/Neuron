import subprocess
import sys
import os
import time

t_start = time.time()
print("=" * 75)
print("Running Neuron ML Full Pipeline (NASA JM1 & Semantic Code Vulnerabilities)...")
print("=" * 75)

script_dir = os.path.dirname(os.path.abspath(__file__))
build_script = os.path.join(script_dir, "build_notebook.py")

# Run build_notebook.py with unbuffered output (-u) so progress is streamed immediately
result = subprocess.run([sys.executable, "-u", build_script], cwd=script_dir)

print("-" * 75)
if result.returncode == 0:
    elapsed = time.time() - t_start
    print(f"[SUCCESS] Pipeline executed successfully in {elapsed:.1f}s.")
    print("Jupyter Notebook and visual figures are generated and completely up to date.")
    print("=" * 75)
else:
    print(f"[ERROR] Pipeline failed with return code {result.returncode}")
    print("=" * 75)
    sys.exit(result.returncode)

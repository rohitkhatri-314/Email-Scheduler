import os
import re

file_path = r"C:\Users\rohit\OneDrive\Desktop\email scheduler\code.txt"
base_dir = r"C:\Users\rohit\OneDrive\Desktop\email scheduler"

with open(file_path, "r", encoding="utf-8") as f:
    lines = f.readlines()

current_files = []
current_content = []
in_code_block = False
file_index = 0

for line in lines:
    if line.startswith("## ") or line.startswith("### "):
        header = line.strip()
        
        if "frontend/src/App.tsx / main.tsx" in header:
            current_files = ["frontend/src/App.tsx", "frontend/src/main.tsx"]
        elif "frontend/src/components/ui.tsx" in header:
            current_files = ["frontend/src/components/ui.tsx"]
        else:
            match = re.search(r'(backend/[/\w\.\-]+|frontend/[/\w\.\-]+|src/[/\w\.\-]+|docker-compose\.yml|README\.md)', header)
            if match:
                path = match.group(1)
                # If path starts with src/, it means backend/src/ because frontend files are specified as frontend/src/
                if path.startswith("src/"):
                    path = "backend/" + path
                current_files = [path]
            else:
                current_files = []
                
        file_index = 0
        in_code_block = False
        continue

    if current_files and file_index < len(current_files):
        if line.startswith("```") and not in_code_block:
            in_code_block = True
            current_content = []
            continue
        elif line.startswith("```") and in_code_block:
            in_code_block = False
            full_path = os.path.join(base_dir, current_files[file_index].replace('/', os.sep))
            os.makedirs(os.path.dirname(full_path), exist_ok=True)
            with open(full_path, "w", encoding="utf-8") as out_f:
                out_f.writelines(current_content)
            print(f"Created {full_path}")
            file_index += 1
            if file_index >= len(current_files):
                current_files = []
            continue
        
        if in_code_block:
            current_content.append(line)

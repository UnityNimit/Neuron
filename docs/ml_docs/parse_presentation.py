import zipfile
import xml.etree.ElementTree as ET
import os

pptx_path = 'docs/ml_docs/presentation_slides_latest.pptx'

def dump_slides():
    with zipfile.ZipFile(pptx_path, 'r') as z:
        # Get slide ordering from presentation.xml
        pres_xml = z.read('ppt/presentation.xml')
        pres_root = ET.fromstring(pres_xml)
        
        # Get slide rels
        pres_rels_xml = z.read('ppt/_rels/presentation.xml.rels')
        pres_rels_root = ET.fromstring(pres_rels_xml)
        rel_map = {rel.attrib['Id']: rel.attrib['Target'] for rel in pres_rels_root}
        
        slide_files = []
        for sldId in pres_root.iter('{http://schemas.openxmlformats.org/presentationml/2006/main}sldId'):
            r_id = sldId.attrib.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')
            if r_id in rel_map:
                target = rel_map[r_id]
                slide_files.append('ppt/' + target if not target.startswith('ppt/') else target)
                
        print(f"Total Slides found: {len(slide_files)}\n")
        
        for idx, s_path in enumerate(slide_files, 1):
            print(f"==================================================")
            print(f"SLIDE {idx}: {s_path}")
            print(f"==================================================")
            
            s_xml = z.read(s_path)
            s_root = ET.fromstring(s_xml)
            
            # Find all text frames / shapes
            paragraphs = []
            for sp in s_root.iter('{http://schemas.openxmlformats.org/presentationml/2006/main}sp'):
                # Extract text
                sp_texts = []
                for p in sp.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}p'):
                    p_text = ''.join([t.text for t in p.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}t') if t.text])
                    if p_text.strip():
                        sp_texts.append(p_text.strip())
                if sp_texts:
                    paragraphs.append(' | '.join(sp_texts))
                    
            for p in paragraphs:
                print(f"  [Text]: {p}")
                
            # Find all tables
            tables = []
            for tbl in s_root.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}tbl'):
                t_rows = []
                for tr in tbl.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}tr'):
                    row_cells = []
                    for tc in tr.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}tc'):
                        c_text = ''.join([t.text for t in tc.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}t') if t.text])
                        row_cells.append(c_text.strip())
                    t_rows.append(row_cells)
                tables.append(t_rows)
                
            if tables:
                print("\n  --- TABLES ON THIS SLIDE ---")
                for t_idx, tbl in enumerate(tables):
                    print(f"  Table {t_idx+1}:")
                    for row in tbl:
                        print("    ", row)
                        
            # Find all image relationships
            s_rels_path = os.path.dirname(s_path) + '/_rels/' + os.path.basename(s_path) + '.rels'
            if s_rels_path in z.namelist():
                rels_root = ET.fromstring(z.read(s_rels_path))
                imgs = [rel.attrib.get('Target', '') for rel in rels_root if 'media/' in rel.attrib.get('Target', '')]
                if imgs:
                    print(f"  [Images]: {imgs}")
            print("\n")

dump_slides()

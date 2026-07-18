#!/usr/bin/env python3
import sys
import json
import os

def main():
    if len(sys.argv) < 2:
        print(json.dumps({
            "error": "Debe especificar la ruta de la imagen",
            "status": "ERROR"
        }))
        return

    img_path = sys.argv[1]
    
    if not os.path.exists(img_path):
        print(json.dumps({
            "error": f"La imagen {img_path} no existe",
            "status": "ERROR"
        }))
        return

    try:
        from ultralytics import YOLO
    except ImportError:
        print(json.dumps({
            "error": "La librería ultralytics no está instalada",
            "status": "ERROR"
        }))
        return

    try:
        model_path = os.path.join(os.path.dirname(__file__), "model", "best.pt")
        if not os.path.exists(model_path):
            model_path = "model/best.pt"
            
        model = YOLO(model_path)
        results = model.predict(img_path, conf=0.25, verbose=False)
        
        defects = []
        
        # Mapping model class name/id to frontend short code
        class_mapping = {
            "short": "SH", "cortocircuito": "SH", "solder_short": "SH", "sh": "SH",
            "spur": "SP", "cobre_espurio": "SP", "spurious_copper": "SP", "sp": "SP",
            "conductive": "SC", "espurio_conductivo": "SC", "sc": "SC",
            "open": "OP", "circuito_abierto": "OP", "open_circuit": "OP", "op": "OP",
            "bite": "MB", "mordedura": "MB", "mouse_bite": "MB", "mb": "MB",
            "hole": "HB", "rotura": "HB", "hole_breakout": "HB", "hb": "HB",
            "sink": "CS", "hundimiento": "CS", "copper_sink": "CS", "cs": "CS",
            "foreign": "CFO", "objeto_extraño": "CFO", "cfo": "CFO",
            "missing": "BMFO", "objeto_faltante": "BMFO", "bmfo": "BMFO"
        }
        
        defect_metadata = {
            "SH": "Cortocircuito",
            "SP": "Cobre Espurio",
            "SC": "Espurio Conductivo",
            "OP": "Circuito Abierto",
            "MB": "Mordedura de Borde",
            "HB": "Rotura de Agujero / Vía",
            "CS": "Hundimiento de Cobre",
            "CFO": "Objeto Extraño Conductivo",
            "BMFO": "Objeto Extraño Faltante"
        }

        for result in results:
            boxes = result.boxes
            for box in boxes:
                cls_id = int(box.cls[0].item())
                cls_name = model.names[cls_id].lower()
                conf = float(box.conf[0].item())
                
                # Try mapping from class_name
                mapped_type = "SH"  # default fallback
                found_map = False
                for key, val in class_mapping.items():
                    if key in cls_name:
                        mapped_type = val
                        found_map = True
                        break
                        
                if not found_map:
                    # Try using ID as fallback mapping (standard PKU or custom order)
                    id_mapping = {
                        0: "HB",
                        1: "MB",
                        2: "OP",
                        3: "SH",
                        4: "SP",
                        5: "SC"
                    }
                    mapped_type = id_mapping.get(cls_id, cls_name.upper()[:4])
                
                # Box coordinates are in normalized xywh (center x, center y, w, h)
                xywhn = box.xywhn[0].tolist()
                x = round(xywhn[0] * 100)
                y = round(xywhn[1] * 100)
                w = round(xywhn[2] * 100)
                h = round(xywhn[3] * 100)
                
                full_name = defect_metadata.get(mapped_type, cls_name.upper())
                
                defects.append({
                    "type": mapped_type,
                    "x": x,
                    "y": y,
                    "width": max(w, 5),
                    "height": max(h, 5),
                    "confidence": round(conf, 3),
                    "explanation": f"Defecto '{full_name}' detectado con {round(conf*100, 1)}% de confianza por YOLOv8."
                })
                
        status = "DEFECTIVE" if len(defects) > 0 else "OK"
        
        output = {
            "status": status,
            "defects": defects,
            "source": "YOLOv8"
        }
        
        print(json.dumps(output))

    except Exception as e:
        print(json.dumps({
            "status": "ERROR",
            "error": str(e)
        }))

if __name__ == "__main__":
    main()

"""Generate the import template. All example rows are fictional.

Each sample kind has two sheets: a list (villages or sampling sites) and its results.
Importing a file replaces every kind whose sheet pair is present in the file.
"""
import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation

REQ = PatternFill("solid", fgColor="F4CCCC")
OPT = PatternFill("solid", fgColor="D9EAD3")
BOLD = Font(bold=True)
NOT_DETECTED = "ตรวจไม่พบ"
TEXT_COLUMNS = {"site_code", "village_code", "sample_date", "screening_date"}

# (column, required, type/format, description, enum or None)
SITE_LIST = [
    ("site_code", True, "ข้อความ", "รหัสจุดเก็บ ห้ามซ้ำใน sheet นี้ จุดที่ย้ายตำแหน่งให้ตั้งรหัสใหม่", None),
    ("site_name", True, "ข้อความ", "ชื่อจุดเก็บ", None),
    ("lat", True, "ทศนิยม WGS84", "ละติจูด เช่น 14.123456", None),
    ("lon", True, "ทศนิยม WGS84", "ลองจิจูด เช่น 100.123456", None),
]


def result_cols(unit, list_sheet, extra=()):
    return [
        ("site_code", True, "ข้อความ", f"รหัสจุดเก็บ ต้องมีอยู่ใน sheet {list_sheet}", None),
        ("sample_date", True, "YYYY-MM-DD (ค.ศ.)", "วันที่เก็บตัวอย่าง", None),
        *extra,
        ("result", True, f"ตัวเลข ({unit}) หรือ \"{NOT_DETECTED}\"",
         f"ผลตรวจ ถ้า lab รายงานว่าตรวจไม่พบให้กรอกคำว่า {NOT_DETECTED} ห้ามใส่ ND, <, หรือ 0", None),
        ("note", False, "ข้อความ", "หมายเหตุ", None),
    ]


SHEETS = {
    "village": {
        "title": "รายชื่อหมู่บ้าน: หนึ่งแถว = หมู่บ้านหนึ่ง",
        "cols": [
            ("village_code", True, "ตัวเลข 8 หลัก", "รหัสหมู่บ้านของกรมการปกครอง ห้ามซ้ำ", None),
            ("village_name", True, "ข้อความ", "ชื่อหมู่บ้าน", None),
            ("moo", False, "ตัวเลข", "หมู่ที่", None),
            ("subdistrict", True, "ข้อความ", "ตำบล", None),
            ("district", True, "ข้อความ", "อำเภอ", None),
            ("province", True, "ข้อความ", "จังหวัด", None),
            ("lat", True, "ทศนิยม WGS84", "ละติจูดของหมู่บ้าน", None),
            ("lon", True, "ทศนิยม WGS84", "ลองจิจูดของหมู่บ้าน", None),
        ],
        "rows": [
            ["99999901", "บ้านตัวอย่างหนึ่ง", 1, "ตำบลสมมติ", "อำเภอสมมติ", "จังหวัดสมมติ", 14.000001, 100.000001],
            ["99999902", "บ้านตัวอย่างสอง", 2, "ตำบลสมมติ", "อำเภอสมมติ", "จังหวัดสมมติ", 14.000002, 100.000002],
            ["99999903", "บ้านตัวอย่างสาม", 3, "ตำบลสมมติ", "อำเภอสมมติ", "จังหวัดสมมติ", 14.000003, 100.000003],
        ],
    },
    "village_screening": {
        "title": "ผลตรวจหมู่บ้าน: ปัสสาวะ total arsenic หนึ่งแถว = หมู่บ้านหนึ่งในวันตรวจหนึ่ง",
        "cols": [
            ("village_code", True, "ตัวเลข 8 หลัก", "รหัสหมู่บ้าน ต้องมีอยู่ใน sheet village", None),
            ("screening_date", True, "YYYY-MM-DD (ค.ศ.)", "วันที่ตรวจ หมู่บ้านเดียวกันห้ามมีสองแถวในวันเดียวกัน", None),
            ("tested_count", True, "จำนวนเต็ม", "จำนวนคนที่ตรวจ", None),
            ("high_count", True, "จำนวนเต็ม", "จำนวนคนที่ค่า ≥ 100 mcg/L ต้องไม่เกิน tested_count", None),
            ("note", False, "ข้อความ", "หมายเหตุ", None),
        ],
        "rows": [
            ["99999901", "2026-03-15", 120, 3, ""],
            ["99999901", "2026-09-10", 110, 1, ""],
            ["99999902", "2026-03-16", 85, 0, "ตรวจแล้วไม่พบ"],
        ],
    },
    "water_site": {
        "title": "จุดเก็บแหล่งน้ำ: หนึ่งแถว = จุดเก็บหนึ่ง",
        "cols": SITE_LIST,
        "rows": [
            ["W-0001", "บ่อตัวอย่าง ก", 14.000011, 100.000011],
            ["W-0002", "ลำห้วยตัวอย่าง", 14.000012, 100.000012],
        ],
    },
    "water": {
        "title": "ผลตรวจแหล่งน้ำ: หน่วย mg/L หนึ่งแถว = ตัวอย่างหนึ่ง",
        "cols": result_cols("mg/L", "water_site"),
        "rows": [
            ["W-0001", "2026-04-01", 0.012, ""],
            ["W-0001", "2026-04-01", 0.009, "ตัวอย่างซ้ำ"],
            ["W-0002", "2026-04-01", NOT_DETECTED, ""],
        ],
    },
    "aquatic_animal_site": {
        "title": "จุดเก็บสัตว์น้ำ: หนึ่งแถว = จุดเก็บหนึ่ง",
        "cols": SITE_LIST,
        "rows": [
            ["A-0001", "บ่อเลี้ยงตัวอย่าง", 14.000021, 100.000021],
        ],
    },
    "aquatic_animal": {
        "title": "ผลตรวจสัตว์น้ำ: หน่วย mg/kg น้ำหนักเปียก หนึ่งแถว = ตัวอย่างหนึ่ง",
        "cols": result_cols("mg/kg", "aquatic_animal_site", extra=[
            ("species", True, "ข้อความ", "ชนิดสัตว์ เช่น ปลานิล หอยขม", None),
            ("tissue", True, "ตัวเลือก", "ส่วนที่ตรวจ", ["เนื้อ", "ทั้งตัว", "อื่นๆ"]),
            ("arsenic_form", True, "ตัวเลือก",
             "total หรือ inorganic ผล total ที่ ≥ 2 mg/kg จะแสดงเป็น \"ต้องตรวจ inorganic\"", ["total", "inorganic"]),
        ]),
        "rows": [
            ["A-0001", "2026-04-02", "ปลานิล", "เนื้อ", "inorganic", 0.35, ""],
            ["A-0001", "2026-04-02", "หอยขม", "ทั้งตัว", "total", 2.4, ""],
            ["A-0001", "2026-04-02", "ปลาตะเพียน", "เนื้อ", "total", NOT_DETECTED, ""],
        ],
    },
    "sediment_site": {
        "title": "จุดเก็บตะกอนท้องน้ำ: หนึ่งแถว = จุดเก็บหนึ่ง (รับเฉพาะตะกอนท้องน้ำ ไม่รับดินทั่วไป)",
        "cols": SITE_LIST,
        "rows": [
            ["S-0001", "ท้องห้วยตัวอย่าง", 14.000031, 100.000031],
        ],
    },
    "sediment": {
        "title": "ผลตรวจตะกอนท้องน้ำ: หน่วย mg/kg น้ำหนักแห้ง หนึ่งแถว = ตัวอย่างหนึ่ง",
        "cols": result_cols("mg/kg", "sediment_site"),
        "rows": [
            ["S-0001", "2026-04-03", 12.5, ""],
        ],
    },
}


def build(path):
    wb = Workbook()
    readme = wb.active
    readme.title = "อ่านก่อน"
    lines = [
        ("Template นำเข้าข้อมูล dashboard แผนที่สารหนู", BOLD),
        ("ข้อมูลในทุก sheet เป็นข้อมูลสมมติ ลบแถวตัวอย่างก่อนกรอกจริง", None),
        ("หัวตาราง: สีแดง = ต้องกรอก, สีเขียว = ไม่บังคับ ห้ามเปลี่ยนชื่อ sheet หรือหัวคอลัมน์", None),
        ("แต่ละชนิดมี 2 sheet คู่กัน: รายชื่อ (village, *_site) และผลตรวจ ชื่อ พิกัด และที่อยู่ กรอกใน sheet รายชื่อเท่านั้น", None),
        ("ผลตรวจต้องอ้างรหัสที่มีใน sheet รายชื่อของชนิดเดียวกัน ที่เดียวกันที่เก็บหลายชนิด ให้กรอกในรายชื่อของแต่ละชนิด", None),
        ("พิกัดใช้ lat/lon ทศนิยม WGS84 วันที่ใช้ YYYY-MM-DD ค.ศ.", None),
        (f"ผลที่ lab รายงานว่าตรวจไม่พบ: กรอกคำว่า {NOT_DETECTED} ในช่อง result", None),
        ("หมู่บ้านหรือจุดที่ยังไม่มีผลตรวจ: ใส่ในรายชื่อได้ แต่จะไม่แสดงบนแผนที่", None),
        ("", None),
        ("การนำเข้า", BOLD),
        ("นำเข้าแล้วข้อมูลเดิมของชนิดที่อยู่ในไฟล์ถูกแทนที่ทั้งหมด ไฟล์จึงต้องมีข้อมูลทุกวันตรวจของชนิดนั้น ไม่ใช่เฉพาะรอบใหม่", None),
        ("ชนิดที่ไม่ต้องการแก้ ให้ลบทั้งคู่ sheet ออกจากไฟล์ ข้อมูลเดิมจะไม่ถูกแตะ ถ้ามี sheet ของชนิดใดไม่ครบคู่ ระบบปฏิเสธทั้งไฟล์", None),
        ("ถ้ามีแถวผิดแม้แถวเดียว ระบบไม่นำเข้าอะไรเลย และแสดงทุกจุดที่ผิดพร้อม sheet แถว และคอลัมน์", None),
        ("", None),
        ("คำถามถึงเจ้าของงาน", BOLD),
        ("1. กรอกรหัสหมู่บ้าน 8 หลักของกรมการปกครองได้ครบทุกหมู่บ้านหรือไม่ ถ้าไม่ได้ หมู่บ้านไหนบ้างที่ไม่มี", None),
        ("2. กรอกตาม template นี้ได้หรือไม่ มีคอลัมน์ที่ขาด เกิน หรือกรอกไม่ได้หรือไม่", None),
        ("", None),
        ("พจนานุกรมคอลัมน์", BOLD),
    ]
    for text, font in lines:
        readme.append([text])
        if font:
            readme.cell(readme.max_row, 1).font = font
    readme.append(["sheet", "column", "ต้องกรอก", "รูปแบบ", "คำอธิบาย", "ค่าที่ใช้ได้"])
    for c in readme[readme.max_row]:
        c.font = BOLD
    for name, spec in SHEETS.items():
        for col, req, fmt, desc, enum in spec["cols"]:
            readme.append([name, col, "ใช่" if req else "", fmt, desc, ", ".join(enum) if enum else ""])
    for col, w in zip("ABCDEF", (22, 16, 10, 28, 70, 30)):
        readme.column_dimensions[col].width = w

    for name, spec in SHEETS.items():
        ws = wb.create_sheet(name)
        ws.append([spec["title"]])
        ws.cell(1, 1).font = BOLD
        ws.append([c[0] for c in spec["cols"]])
        for row in spec["rows"]:
            ws.append(row)
        for i, (col, req, fmt, desc, enum) in enumerate(spec["cols"], start=1):
            cell = ws.cell(2, i)
            cell.font = BOLD
            cell.fill = REQ if req else OPT
            cell.alignment = Alignment(horizontal="center")
            letter = cell.column_letter
            ws.column_dimensions[letter].width = max(14, len(col) + 4)
            if enum:
                dv = DataValidation(type="list", formula1='"' + ",".join(enum) + '"', allow_blank=not req)
                ws.add_data_validation(dv)
                dv.add(f"{letter}3:{letter}5000")
            if col in TEXT_COLUMNS:
                for r in range(3, 501):
                    ws.cell(r, i).number_format = "@"
        ws.freeze_panes = "A3"
    wb.save(path)


if __name__ == "__main__":
    build(sys.argv[1])

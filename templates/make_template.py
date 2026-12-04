"""Generate the draft import template. All example rows are fictional."""
import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation

REQ = PatternFill("solid", fgColor="F4CCCC")
OPT = PatternFill("solid", fgColor="D9EAD3")
BOLD = Font(bold=True)

# (column, required, type/format, description, enum or None)
COMMON_SITE = [
    ("site_code", True, "ข้อความ", "รหัสจุดเก็บที่หน่วยงานตั้ง ใช้ซ้ำทุกรอบสำหรับจุดเดิม", None),
    ("site_name", True, "ข้อความ", "ชื่อจุดเก็บ", None),
    ("lat", True, "ทศนิยม WGS84", "ละติจูด เช่น 14.123456", None),
    ("lon", True, "ทศนิยม WGS84", "ลองจิจูด เช่น 100.123456", None),
    ("sample_date", True, "YYYY-MM-DD (ค.ศ.)", "วันที่เก็บตัวอย่าง", None),
]
RESULT = [
    ("result", False, "ตัวเลข", "ผลตรวจ เว้นว่างถ้าต่ำกว่า LOD", None),
    ("below_lod", True, "Y / N", "Y = ต่ำกว่า LOD (ตรวจแล้ววัดไม่ได้)", ["Y", "N"]),
    ("lod", False, "ตัวเลข", "ค่า LOD ของห้องแล็บ หน่วยเดียวกับ result", None),
    ("note", False, "ข้อความ", "หมายเหตุ", None),
]

SHEETS = {
    "village": {
        "title": "หมู่บ้าน: ผลตรวจปัสสาวะ total arsenic (หน่วย mcg/L) หนึ่งแถว = หมู่บ้านหนึ่งในรอบตรวจหนึ่ง",
        "cols": [
            ("village_code", True, "ตัวเลข 8 หลัก", "รหัสหมู่บ้านของกรมการปกครอง", None),
            ("village_name", True, "ข้อความ", "ชื่อหมู่บ้าน", None),
            ("moo", False, "ตัวเลข", "หมู่ที่", None),
            ("subdistrict", True, "ข้อความ", "ตำบล", None),
            ("district", True, "ข้อความ", "อำเภอ", None),
            ("province", True, "ข้อความ", "จังหวัด", None),
            ("lat", True, "ทศนิยม WGS84", "ละติจูดของหมู่บ้าน", None),
            ("lon", True, "ทศนิยม WGS84", "ลองจิจูดของหมู่บ้าน", None),
            ("round_label", True, "ข้อความ", "ชื่อรอบตรวจ เช่น 2026-1", None),
            ("screening_date", True, "YYYY-MM-DD (ค.ศ.)", "วันที่ตรวจ (วันแรกของรอบ)", None),
            ("tested_count", True, "จำนวนเต็ม", "จำนวนคนที่ตรวจ", None),
            ("high_count", True, "จำนวนเต็ม", "จำนวนคนที่ค่า ≥ 100 mcg/L ต้องไม่เกิน tested_count", None),
            ("note", False, "ข้อความ", "หมายเหตุ", None),
        ],
        "rows": [
            ["99999901", "บ้านตัวอย่างหนึ่ง", 1, "ตำบลสมมติ", "อำเภอสมมติ", "จังหวัดสมมติ",
             14.000001, 100.000001, "2026-1", "2026-03-15", 120, 3, ""],
            ["99999902", "บ้านตัวอย่างสอง", 2, "ตำบลสมมติ", "อำเภอสมมติ", "จังหวัดสมมติ",
             14.000002, 100.000002, "2026-1", "2026-03-16", 85, 0, "ตรวจแล้วไม่พบ"],
        ],
    },
    "water": {
        "title": "แหล่งน้ำ: หน่วย mg/L หนึ่งแถว = ตัวอย่างหนึ่ง",
        "cols": COMMON_SITE[:4] + [
            ("water_type", True, "ตัวเลือก", "ชนิดน้ำ ใช้เลือกเกณฑ์", ["บาดาล", "ผิวดิน", "ประปา", "บ่อตื้น"]),
            ("water_use", False, "ตัวเลือก", "การใช้น้ำ", ["บริโภค", "อุปโภค", "เกษตร", "อื่นๆ"]),
        ] + COMMON_SITE[4:] + RESULT,
        "rows": [
            ["W-0001", "บ่อตัวอย่าง ก", 14.000011, 100.000011, "บาดาล", "บริโภค", "2026-04-01",
             0.012, "N", 0.001, ""],
            ["W-0002", "ลำห้วยตัวอย่าง", 14.000012, 100.000012, "ผิวดิน", "เกษตร", "2026-04-01",
             None, "Y", 0.001, ""],
        ],
    },
    "aquatic_animal": {
        "title": "สัตว์น้ำ: หน่วย mg/kg น้ำหนักเปียก หนึ่งแถว = ตัวอย่างหนึ่ง",
        "cols": COMMON_SITE[:4] + [
            ("species", True, "ข้อความ", "ชนิดสัตว์ เช่น ปลานิล หอยขม", None),
            ("tissue", True, "ตัวเลือก", "ส่วนที่ตรวจ", ["เนื้อ", "ทั้งตัว", "อื่นๆ"]),
            ("arsenic_form", True, "ตัวเลือก", "total หรือ inorganic เกณฑ์ไทย 2 mg/kg ใช้กับ inorganic", ["total", "inorganic"]),
        ] + COMMON_SITE[4:] + RESULT,
        "rows": [
            ["A-0001", "บ่อเลี้ยงตัวอย่าง", 14.000021, 100.000021, "ปลานิล", "เนื้อ", "inorganic",
             "2026-04-02", 0.35, "N", 0.01, ""],
            ["A-0002", "บ่อเลี้ยงตัวอย่าง", 14.000021, 100.000021, "หอยขม", "ทั้งตัว", "total",
             "2026-04-02", 2.4, "N", 0.01, "total ใช้เกณฑ์ inorganic ตรงๆ ไม่ได้"],
        ],
    },
    "sediment": {
        "title": "ตะกอนดิน: หน่วย mg/kg น้ำหนักแห้ง หนึ่งแถว = ตัวอย่างหนึ่ง",
        "cols": COMMON_SITE[:4] + [
            ("sediment_type", True, "ตัวเลือก", "ตะกอนท้องน้ำ หรือดินทั่วไป", ["ตะกอนท้องน้ำ", "ดิน"]),
        ] + COMMON_SITE[4:] + RESULT,
        "rows": [
            ["S-0001", "ท้องห้วยตัวอย่าง", 14.000031, 100.000031, "ตะกอนท้องน้ำ", "2026-04-03",
             12.5, "N", 0.5, ""],
        ],
    },
}


def build(path):
    wb = Workbook()
    readme = wb.active
    readme.title = "อ่านก่อน"
    lines = [
        ("Template นำเข้าข้อมูล dashboard แผนที่สารหนู (ร่าง)", BOLD),
        ("ข้อมูลในทุก sheet เป็นข้อมูลสมมติ ลบแถวตัวอย่างก่อนกรอกจริง", None),
        ("หัวตาราง: สีแดง = ต้องกรอก, สีเขียว = ไม่บังคับ ห้ามเปลี่ยนชื่อหัวคอลัมน์", None),
        ("พิกัดใช้ lat/lon ทศนิยม WGS84 วันที่ใช้ YYYY-MM-DD ค.ศ.", None),
        ("ผลต่ำกว่า LOD: below_lod = Y และเว้น result ว่าง ห้ามใส่ ND, <, หรือ 0", None),
        ("หมู่บ้านที่ยังไม่ได้ตรวจในรอบนั้น: ไม่ต้องมีแถว", None),
        ("", None),
        ("คำถามที่ template นี้ใช้ถามเจ้าของข้อมูล", BOLD),
        ("1. มีรหัสหมู่บ้าน 8 หลัก และรหัสจุดเก็บอยู่แล้วหรือไม่ ถ้าไม่มีจะตั้งให้ได้หรือไม่", None),
        ("2. ไฟล์หมู่บ้านมียอดรวมต่อหมู่บ้านอยู่แล้ว หรือต้องสรุปจากข้อมูลรายบุคคล", None),
        ("3. ค่าต่ำกว่า LOD ในไฟล์เดิมเขียนอย่างไร แปลงเป็น below_lod ได้หรือไม่", None),
        ("4. ผลสัตว์น้ำเป็น total หรือ inorganic arsenic", None),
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
    for col, w in zip("ABCDEF", (16, 16, 10, 20, 60, 30)):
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
            if col in ("site_code", "village_code", "sample_date", "screening_date", "round_label"):
                for r in range(3, 501):
                    ws.cell(r, i).number_format = "@"
        ws.freeze_panes = "A3"
    wb.save(path)


if __name__ == "__main__":
    build(sys.argv[1])

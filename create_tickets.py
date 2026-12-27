import os
from PIL import Image, ImageDraw, ImageFont

OUTPUT_DIR = "generated_tickets"
os.makedirs(OUTPUT_DIR, exist_ok=True)

tickets = [
    {"airline": "Qatar_Airways", "title": "QATAR AIRWAYS", "tagline": "Going Places Together", "color": "#5C0632", "flight": "QR702", "from": "DOHA (DOH)", "dep": "01:45 AM", "gate": "A7", "seat": "14A"},
    {"airline": "Emirates", "title": "EMIRATES", "tagline": "Fly Better", "color": "#D71921", "flight": "EK215", "from": "DUBAI (DXB)", "dep": "02:20 AM", "gate": "B16", "seat": "18A"},
    {"airline": "British_Airways", "title": "BRITISH AIRWAYS", "tagline": "To Fly. To Serve.", "color": "#075AAA", "flight": "BA178", "from": "LONDON (LHR)", "dep": "03:10 PM", "gate": "B32", "seat": "12A"},
    {"airline": "Delta_Air_Lines", "title": "DELTA AIR LINES", "tagline": "KEEP CLIMBING", "color": "#003366", "flight": "DL1420", "from": "ATLANTA (ATL)", "dep": "04:25 PM", "gate": "F12", "seat": "20C"},
    {"airline": "United_Airlines", "title": "UNITED AIRLINES", "tagline": "Fly the Friendly Skies", "color": "#005DAA", "flight": "UA1234", "from": "CHICAGO (ORD)", "dep": "05:40 PM", "gate": "C28", "seat": "16B"},
    {"airline": "Turkish_Airlines", "title": "TURKISH AIRLINES", "tagline": "Widen Your World", "color": "#C70A0C", "flight": "TK001", "from": "ISTANBUL (IST)", "dep": "06:30 PM", "gate": "D17", "seat": "15A"},
    {"airline": "Lufthansa", "title": "LUFTHANSA", "tagline": "Say yes to the world", "color": "#05164D", "flight": "LH400", "from": "FRANKFURT (FRA)", "dep": "07:15 PM", "gate": "Z41", "seat": "17C"},
    {"airline": "Ethiopian_Airlines", "title": "ETHIOPIAN AIRLINES", "tagline": "The New Spirit of Africa", "color": "#078930", "flight": "ET508", "from": "ADDIS ABABA (ADD)", "dep": "08:20 PM", "gate": "B22", "seat": "19A"},
]

def get_font(size, bold=False):
    font_name = "arialbd.ttf" if bold else "arial.ttf"
    try:
        return ImageFont.truetype(font_name, size)
    except IOError:
        return ImageFont.load_default()

f_header = get_font(26, bold=True)
f_sub = get_font(16, bold=False)
f_label = get_font(13, bold=True)
f_val = get_font(20, bold=True)
f_big = get_font(22, bold=True)

W, H = 900, 320
generated_images = []

for t in tickets:
    img = Image.new("RGB", (W, H), "#F8F9FA")
    draw = ImageDraw.Draw(img)

    draw.rectangle([0, 0, W, 65], fill=t["color"])
    draw.rectangle([0, 0, W - 1, H - 1], outline="#CCCCCC", width=2)

    draw.text((25, 18), t["title"], fill="white", font=f_header)
    draw.text((380, 22), "BOARDING PASS", fill="white", font=f_val)
    draw.text((660, 24), t["tagline"], fill="#EEEEEE", font=f_sub)

    for y in range(85, 290, 6):
        thickness = 3 if (y % 12 == 0) else 1
        draw.rectangle([25, y, 70, y + thickness], fill="#222222")

    draw.text((95, 85), "PASSENGER", fill="#666666", font=f_label)
    draw.text((95, 105), "AL NAS BEST", fill="#111111", font=f_val)

    draw.text((95, 155), "FROM", fill="#666666", font=f_label)
    draw.text((95, 175), t["from"], fill="#111111", font=f_val)

    draw.text((95, 225), "TO", fill="#666666", font=f_label)
    draw.text((95, 245), "NEW YORK (JFK)", fill="#111111", font=f_val)

    draw.text((380, 85), "FLIGHT", fill="#666666", font=f_label)
    draw.text((380, 105), t["flight"], fill="#111111", font=f_big)

    draw.text((380, 175), "DEPARTURE", fill="#666666", font=f_label)
    draw.text((380, 195), t["dep"], fill="#111111", font=f_val)

    draw.text((560, 85), "DATE", fill="#666666", font=f_label)
    draw.text((560, 105), "24 NOV 2026", fill="#111111", font=f_val)

    draw.text((560, 175), "GATE", fill="#666666", font=f_label)
    draw.text((560, 195), t["gate"], fill="#111111", font=f_big)

    draw.text((660, 175), "SEAT", fill="#666666", font=f_label)
    draw.text((660, 195), t["seat"], fill="#111111", font=f_big)

    draw.line([(750, 65), (750, H)], fill="#BBBBBB", width=2)
    draw.text((765, 90), "FLIGHT", fill="#666666", font=f_label)
    draw.text((765, 110), t["flight"], fill=t["color"], font=f_val)
    draw.text((765, 155), "GATE / SEAT", fill="#666666", font=f_label)
    draw.text((765, 175), f"{t['gate']} / {t['seat']}", fill="#111111", font=f_val)
    draw.text((765, 225), "STATUS", fill="#666666", font=f_label)
    draw.text((765, 245), "CONFIRMED", fill="#078930", font=f_label)

    output_path = os.path.join(OUTPUT_DIR, t["airline"] + "_Boarding_Pass.png")
    img.save(output_path, format="PNG")
    generated_images.append(img)
    print("SUCCESS:", output_path)

grid = Image.new("RGB", (W * 2 + 30, H * 4 + 50), "#E5E7EB")
for i, card in enumerate(generated_images):
    col = i % 2
    row = i // 2
    grid.paste(card, (10 + col * (W + 10), 10 + row * (H + 10)))

grid.save(os.path.join(OUTPUT_DIR, "All_Airlines_Grid.png"), format="PNG")
print("\nALL 8 AIRLINE IMAGES CREATED!")

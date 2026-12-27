import os
from PIL import Image, ImageDraw, ImageFont

OUTPUT_DIR = "generated_itineraries"
os.makedirs(OUTPUT_DIR, exist_ok=True)

itineraries = [
    {"airline": "Qatar_Airways", "title": "QATAR AIRWAYS", "header_bg": "#5C0632", "header_fg": "#FFFFFF", "pnr": "QR9KJE", "eticket": "157-2490184721", "flight": "QR 001", "aircraft": "Boeing 777-300ER", "dep_city": "DOHA (DOH)", "dep_time": "15 JAN 2027, 08:00", "arr_city": "LONDON (LHR)", "arr_time": "15 JAN 2027, 13:35", "seat": "12A", "baggage": "30 kg"},
    {"airline": "Emirates", "title": "Emirates", "header_bg": "#D71921", "header_fg": "#FFFFFF", "pnr": "EK4A7P", "eticket": "176-8332019485", "flight": "EK 217", "aircraft": "Airbus A380-800", "dep_city": "DUBAI (DXB)", "dep_time": "15 JAN 2027, 08:30", "arr_city": "NEW YORK (JFK)", "arr_time": "15 JAN 2027, 15:55", "seat": "12A", "baggage": "2 x 23 kg"},
    {"airline": "British_Airways", "title": "BRITISH AIRWAYS", "header_bg": "#075AAA", "header_fg": "#FFFFFF", "pnr": "BA7F6Z", "eticket": "125-4920183746", "flight": "BA 217", "aircraft": "Boeing 777-200", "dep_city": "LONDON (LHR)", "dep_time": "15 JAN 2027, 08:25", "arr_city": "NEW YORK (JFK)", "arr_time": "15 JAN 2027, 11:55", "seat": "12A", "baggage": "1 x 23 kg"},
    {"airline": "Delta_Air_Lines", "title": "DELTA", "header_bg": "#003366", "header_fg": "#FFFFFF", "pnr": "DL5R7K", "eticket": "006-7382910482", "flight": "DL 106", "aircraft": "Airbus A330-900neo", "dep_city": "NEW YORK (JFK)", "dep_time": "15 JAN 2027, 09:30", "arr_city": "LONDON (LHR)", "arr_time": "15 JAN 2027, 07:35", "seat": "12A", "baggage": "1 x 23 kg"},
    {"airline": "United_Airlines", "title": "UNITED", "header_bg": "#002244", "header_fg": "#FFFFFF", "pnr": "UA5N8T", "eticket": "016-5928374610", "flight": "UA 901", "aircraft": "Boeing 777-300ER", "dep_city": "SAN FRANCISCO (SFO)", "dep_time": "15 JAN 2027, 10:15", "arr_city": "FRANKFURT (FRA)", "arr_time": "15 JAN 2027, 10:15", "seat": "12A", "baggage": "1 x 23 kg"},
    {"airline": "Turkish_Airlines", "title": "TURKISH AIRLINES", "header_bg": "#C70A0C", "header_fg": "#FFFFFF", "pnr": "TK7L6D", "eticket": "235-6192837450", "flight": "TK 761", "aircraft": "Airbus A330-300", "dep_city": "ISTANBUL (IST)", "dep_time": "15 JAN 2027, 01:25", "arr_city": "DUBAI (DXB)", "arr_time": "15 JAN 2027, 06:55", "seat": "12A", "baggage": "30 kg"},
    {"airline": "Lufthansa", "title": "LUFTHANSA", "header_bg": "#05164D", "header_fg": "#F9BA00", "pnr": "LH3Z7J", "eticket": "220-38475691020", "flight": "LH 401", "aircraft": "Boeing 747-8", "dep_city": "CHICAGO (ORD)", "dep_time": "15 JAN 2027, 10:45", "arr_city": "FRANKFURT (FRA)", "arr_time": "15 JAN 2027, 15:20", "seat": "24A", "baggage": "1 x 23 kg"},
    {"airline": "Ethiopian_Airlines", "title": "Ethiopian Airlines", "header_bg": "#F8F9FA", "header_fg": "#078930", "pnr": "ET6B4C", "eticket": "071-9283746512", "flight": "ET 500", "aircraft": "Boeing 787 Dreamliner", "dep_city": "ADDIS ABABA (ADD)", "dep_time": "15 JAN 2027, 22:50", "arr_city": "WASHINGTON DULLES (IAD)", "arr_time": "15 JAN 2027, 07:45", "seat": "18A", "baggage": "1 x 23 kg"},
]

def get_font(size, bold=False):
    font_name = "arialbd.ttf" if bold else "arial.ttf"
    try:
        return ImageFont.truetype(font_name, size)
    except IOError:
        return ImageFont.load_default()

f_brand = get_font(22, bold=True)
f_title = get_font(15, bold=True)
f_badge = get_font(11, bold=True)
f_label = get_font(11, bold=False)
f_val = get_font(13, bold=True)

W, H = 440, 480
cards = []

for item in itineraries:
    img = Image.new("RGB", (W, H), "#FFFFFF")
    draw = ImageDraw.Draw(img)

    # Outer border
    draw.rectangle([0, 0, W - 1, H - 1], outline="#D1D5DB", width=2)

    # Top Header Bar
    draw.rectangle([0, 0, W, 62], fill=item["header_bg"])
    draw.text((20, 18), item["title"], fill=item["header_fg"], font=f_brand)
    if item["airline"] == "Ethiopian_Airlines":
        draw.line([(0, 62), (W, 62)], fill="#078930", width=3)

    # Title + CONFIRMED Badge
    draw.text((20, 80), "FLIGHT ITINERARY &", fill="#111827", font=f_title)
    draw.text((20, 98), "E-TICKET CONFIRMATION", fill="#111827", font=f_title)
    draw.rounded_rectangle([320, 82, 418, 108], radius=4, fill="#2E7D32")
    draw.text((333, 89), "CONFIRMED", fill="#FFFFFF", font=f_badge)

    draw.line([(20, 125), (W - 20, 125)], fill="#E5E7EB", width=1)

    # Booking Reference & E-Ticket
    draw.text((20, 138), "Booking Reference (PNR)", fill="#6B7280", font=f_label)
    draw.text((20, 154), item["pnr"], fill="#111827", font=f_val)

    draw.text((220, 138), "E-Ticket", fill="#6B7280", font=f_label)
    draw.text((220, 154), item["eticket"], fill="#111827", font=f_val)

    # Passenger
    draw.text((20, 188), "Passenger", fill="#6B7280", font=f_label)
    draw.text((20, 204), "DOE / JOHN MR", fill="#111827", font=f_val)

    draw.line([(20, 232), (W - 20, 232)], fill="#E5E7EB", width=1)

    # Flight & Aircraft
    draw.text((20, 245), "Flight", fill="#6B7280", font=f_label)
    draw.text((20, 261), f"{item['flight']} | {item['aircraft']}", fill="#111827", font=f_val)

    # Departure -> Arrival
    draw.text((20, 295), "Departure", fill="#6B7280", font=f_label)
    draw.text((20, 311), item["dep_city"], fill="#111827", font=f_val)
    draw.text((20, 328), item["dep_time"], fill="#374151", font=f_label)

    draw.text((195, 311), "->", fill="#6B7280", font=f_val)

    draw.text((220, 295), "Arrival", fill="#6B7280", font=f_label)
    draw.text((220, 311), item["arr_city"], fill="#111827", font=f_val)
    draw.text((220, 328), item["arr_time"], fill="#374151", font=f_label)

    # Seat & Baggage
    draw.text((20, 362), "Seat", fill="#6B7280", font=f_label)
    draw.text((20, 378), item["seat"], fill="#111827", font=f_val)

    draw.text((220, 362), "Baggage", fill="#6B7280", font=f_label)
    draw.text((220, 378), item["baggage"], fill="#111827", font=f_val)

    # Bottom Barcode
    for x in range(20, 210, 5):
        bar_w = 3 if (x % 10 == 0) else 1
        draw.rectangle([x, 415, x + bar_w, 455], fill="#111827")

    out_file = os.path.join(OUTPUT_DIR, f"{item['airline']}_Itinerary.png")
    img.save(out_file, format="PNG")
    cards.append(img)
    print("CREATED:", out_file)

# Assemble 4x2 Grid
grid = Image.new("RGB", (W * 4 + 50, H * 2 + 30), "#E5E7EB")
for idx, card in enumerate(cards):
    col = idx % 4
    row = idx // 4
    grid.paste(card, (10 + col * (W + 10), 10 + row * (H + 10)))

grid.save(os.path.join(OUTPUT_DIR, "All_Itineraries_Grid.png"), format="PNG")
print("\nALL 8 ITINERARIES + 4x2 GRID CREATED!")

#!/bin/bash
# Zyada demo products aur vendors (sirf ek baar chalana)
API=localhost:4000/api

login() {
  curl -s -X POST $API/auth/login -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"12345678\"}" | grep -o '"token":"[^"]*"' | cut -d'"' -f4
}

register_vendor() {
  curl -s -X POST $API/auth/register -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"12345678\",\"name\":\"$2\",\"role\":\"VENDOR\",\"vendor\":{\"businessName\":\"$2\",\"taxId\":\"$3\",\"bankAccount\":\"PK00TEST$3\"}}" > /dev/null
}

# add TOKEN NAME DESCRIPTION PRICE_MINOR CATEGORY STOCK
add() {
  curl -s -X POST $API/products -H "Content-Type: application/json" -H "Authorization: Bearer $1" \
    -d "{\"name\":\"$2\",\"description\":\"$3\",\"priceMinor\":$4,\"category\":\"$5\",\"stock\":$6}" > /dev/null
  echo "added: $2"
}

register_vendor v2@v.com StyleHouse 456
register_vendor v3@v.com HomeNest 789
register_vendor v5@v.com SportsZone 654
register_vendor v6@v.com GlowBeauty 987
register_vendor v7@v.com ToyLand 147

T1=$(login v@v.com)
T2=$(login v2@v.com)
T3=$(login v3@v.com)
T5=$(login v5@v.com)
T6=$(login v6@v.com)
T7=$(login v7@v.com)

# Electronics (TechZone)
add "$T1" "Wireless earbuds" "True wireless earbuds with charging case" 320000 Electronics 40
add "$T1" "Laptop backpack" "Water resistant backpack with laptop sleeve" 380000 Electronics 25
add "$T1" "Smartphone 128GB" "6.5 inch display, dual camera" 4500000 Electronics 10
add "$T1" "Gaming mouse" "RGB gaming mouse, 6 buttons" 120000 Electronics 35
add "$T1" "Mechanical keyboard" "Blue switch mechanical keyboard" 250000 Electronics 20
add "$T1" "HD webcam" "1080p webcam with microphone" 180000 Electronics 22

# Fashion (StyleHouse)
add "$T2" "Winter hoodie" "Warm fleece hoodie" 350000 Fashion 30
add "$T2" "Leather wallet" "Genuine leather wallet" 150000 Fashion 45
add "$T2" "Sunglasses" "UV protection sunglasses" 180000 Fashion 28
add "$T2" "Casual shirt" "Slim fit cotton shirt" 260000 Fashion 32
add "$T2" "White sneakers" "Everyday casual sneakers" 720000 Fashion 18
add "$T2" "Ladies handbag" "Stylish shoulder bag" 550000 Fashion 15

# Home (HomeNest)
add "$T3" "Accent sofa chair" "Comfortable cushioned chair" 2200000 Home 6
add "$T3" "Cushion cover set" "Set of 4 decorative covers" 90000 Home 50
add "$T3" "Bedsheet set" "Double bed cotton bedsheet" 280000 Home 24
add "$T3" "Wall art frame" "Modern framed wall art" 130000 Home 20
add "$T3" "Storage basket" "Woven storage basket" 85000 Home 40

# Beauty (GlowBeauty)
add "$T6" "Face wash" "Gentle daily face wash" 65000 Beauty 60
add "$T6" "Moisturizer" "Hydrating face moisturizer" 120000 Beauty 45
add "$T6" "Perfume" "Long lasting fragrance 100ml" 450000 Beauty 20
add "$T6" "Lipstick" "Matte finish lipstick" 75000 Beauty 55
add "$T6" "Hair dryer" "Ionic hair dryer 2000W" 220000 Beauty 16

# Sports (SportsZone)
add "$T5" "Yoga mat" "Non slip yoga mat" 110000 Sports 35
add "$T5" "Dumbbell set" "Adjustable dumbbell set" 420000 Sports 12
add "$T5" "Football" "Size 5 match football" 95000 Sports 40
add "$T5" "Cricket bat" "English willow cricket bat" 380000 Sports 10
add "$T5" "Water bottle" "Steel sports bottle 1 litre" 55000 Sports 70

# Toys (ToyLand)
add "$T7" "Teddy bear" "Soft plush teddy bear" 140000 Toys 30
add "$T7" "Building blocks" "200 piece building blocks" 160000 Toys 25
add "$T7" "RC car" "Remote control racing car" 320000 Toys 14
add "$T7" "Jigsaw puzzle" "500 piece puzzle" 70000 Toys 38
echo "Done"
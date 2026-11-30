#!/bin/bash
# Demo data: 3 naye vendors aur kai products (sirf ek baar chalana)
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
register_vendor v4@v.com BookCorner 321

T1=$(login v@v.com)
T2=$(login v2@v.com)
T3=$(login v3@v.com)
T4=$(login v4@v.com)

add "$T1" "Bluetooth speaker" "Portable speaker with deep bass" 350000 Electronics 15
add "$T1" "Smart watch" "Fitness tracking and notifications" 850000 Electronics 8
add "$T1" "Power bank 20000mAh" "Fast charging power bank" 280000 Electronics 20

add "$T2" "Cotton kurta" "Soft cotton, summer wear" 220000 Fashion 25
add "$T2" "Denim jacket" "Classic blue denim jacket" 480000 Fashion 10
add "$T2" "Running shoes" "Light and comfortable" 650000 Fashion 12

add "$T3" "Desk lamp" "LED lamp with adjustable arm" 180000 Home 30
add "$T3" "Ceramic mug set" "Set of 4 mugs" 120000 Home 40
add "$T3" "Wall clock" "Modern silent wall clock" 150000 Home 18

add "$T4" "Python programming book" "Beginner to advanced" 95000 Books 50
add "$T4" "Web development handbook" "HTML, CSS, JavaScript and React" 110000 Books 35
echo "Done"
# CaneBook (บัญชีรถอ้อย)

บันทึกรายรับรายจ่าย ค่าน้ำมัน ค่าซ่อมรถ และเงินเบิกล่วงหน้า แยกตามงานและรถ สำหรับงานตัดและขนอ้อย

React + TypeScript (Vite) บน Vercel, ข้อมูลและ login อยู่บน Supabase

## Deploy

**1. Supabase**

1. สร้าง project ใหม่ (แนะนำ region Singapore)
2. SQL Editor: วางไฟล์ `supabase/migrations/20261207000000_init.sql` แล้ว Run ครั้งเดียว
3. Authentication > Users > Add user: สร้างอีเมลและรหัสผ่านของเจ้าของ แล้วติ๊ก Auto Confirm
4. Authentication > Sign In / Providers: ปิด "Allow new users to sign up" เพราะแอปไม่มีหน้าสมัคร
5. คัดลอก Project URL และ publishable key (ห้ามใช้ secret / service_role key)

**2. Vercel**

```bash
npm i
npx vercel link
npx vercel env add VITE_SUPABASE_URL production
npx vercel env add VITE_SUPABASE_KEY production
npx vercel --prod
```

หรือ push ขึ้น GitHub แล้ว Import ใน Vercel โดยใส่ env 2 ตัวเดียวกัน ถ้าเปลี่ยนค่า env ต้อง deploy ใหม่

**3. มือถือ** เปิด URL แล้วเลือก "เพิ่มไปยังหน้าจอโฮม"

## Dev

```bash
cp .env.example .env.local   # ใส่ค่า 2 ตัว
npm i && npm run dev
npm test
```

## โครงสร้าง

| ไฟล์ | หน้าที่ |
| --- | --- |
| `src/lib/calc.ts` | สูตรกำไร เงินเบิกค้าง กม./ลิตร |
| `src/lib/entry.ts` | กติกาฟอร์ม: คำนวณอัตโนมัติ, validate, แปลงเป็นรายการ |
| `src/lib/backend.ts` | จุดเดียวที่คุยกับ Supabase เปลี่ยนเป็น API อื่นได้ที่นี่ |
| `src/lib/range.ts` | ช่วงเวลาและข้อมูลกราฟในหน้าสถิติ |
| `src/styles.css` | สี ฟอนต์ และ style ทั้งหมด (ตัวแปรสีอยู่บนสุด) |
| `src/views`, `src/ui` | หน้าจอและ component |

## กติกาบัญชี

- กำไร = รายรับ − รายจ่าย − ค่าแรงเต็มจำนวน
- เงินเบิกและเงินคืนไม่นับเป็นรายจ่าย ยอดค้าง = เบิก − หักจากค่าแรง − คืน
- รายรับนับทันทีที่จด ยังไม่แยกสถานะค้างรับ
- กม./ลิตร คิดจากเลขไมล์ครั้งแรกถึงครั้งล่าสุด จะแม่นเมื่อเติมเต็มถังและจดทุกครั้ง
- 1 บัญชี login = 1 กิจการ ใช้บัญชีเดียวกันได้หลายเครื่อง

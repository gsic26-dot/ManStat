const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const stagingDir = path.join(rootDir, '.temp_user_bundle');

console.log('Packaging ManStat User Management Files...');

if (fs.existsSync(stagingDir)) {
  fs.rmSync(stagingDir, { recursive: true, force: true });
}
fs.mkdirSync(stagingDir, { recursive: true });

const files = [
  'src/lib/auth/roles.ts',
  'src/lib/auth/serverAuth.ts',
  'src/lib/auth/__tests__/roles.test.ts',
  'src/middleware.ts',
  'src/app/api/auth/login/route.ts',
  'src/app/api/auth/me/route.ts',
  'src/app/api/auth/logout/route.ts',
  'src/app/api/admin/staff/route.ts',
  'src/app/login/page.tsx',
  'src/app/admin/page.tsx',
  'src/app/page.tsx',
  'src/components/navigation/UserProfileDropdown.tsx',
  'src/context/UserSettingsContext.tsx',
  'src/components/settings/UserSettingsModal.tsx',
  'src/components/views/ViewStaffDirectory.tsx',
  'src/lib/db/serverDb.ts',
  'src/lib/data/schoolData.ts',
  'src/types/database.types.ts',
  'data/manstat_db.json',
  'scripts/test-rbac-e2e.ts'
];

for (const rel of files) {
  const srcPath = path.join(rootDir, rel);
  const destPath = path.join(stagingDir, rel);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.copyFileSync(srcPath, destPath);
  console.log(`Copied: ${rel}`);
}

const readmeContent = `# เอกสารไฟล์ระบบจัดการผู้ใช้และสิทธิ์การเข้าถึง (User Management & RBAC)
## โครงการ ManStat (โรงเรียนชุมชนบ้านตะขบ)

ไฟล์ชุดนี้รวบรวมโค้ดและฐานข้อมูลทั้งหมดที่เกี่ยวข้องกับระบบ **User Management, Authentication, Session, RBAC (Role-Based Access Control) และการตั้งค่าส่วนบุคคล** ไว้อย่างครบถ้วน:

---

### 1. หมวดความปลอดภัยและการตรวจสอบสิทธิ์หลัก (Core Auth & RBAC)
- **\`src/lib/auth/roles.ts\`**: ฟังก์ชันมาตรฐานสำหรับแปลงสิทธิ์ (\`mapAccessLevelToRole\`), ตรวจสอบสิทธิ์ผู้ดูแลระบบ (\`isAdminRole\`), ข้อความแสดงบทบาท (\`formatRoleTitle\`), และ Badge Styling (\`getRoleBadgeConfig\`)
- **\`src/lib/auth/serverAuth.ts\`**: ตรวจสอบ Session ฝั่งเซิร์ฟเวอร์ (\`getSessionUser\`) และ Guard สิทธิ์แอดมินสำหรับ API Routes (\`verifyAdminSession\`)
- **\`src/middleware.ts\`**: Edge Middleware คัดกรองการเข้าถึงหน้าเว็บ ดักจับผู้ใช้ที่ยังไม่ล็อกอิน และป้องกันหน้า \`/admin/*\` ไม่ให้ผู้ใช้ทั่วไปเข้าถึง
- **\`src/lib/auth/__tests__/roles.test.ts\`**: Unit Test ตรวจสอบกฎการแปลงสิทธิ์และระดับความปลอดภัย

---

### 2. หมวด API Routes (Authentication & Admin APIs)
- **\`src/app/api/auth/login/route.ts\`**: ตรวจสอบชื่อผู้ใช้/รหัสผ่าน ค้นหาข้อมูลใน \`data/manstat_db.json\` และออก Cookie (\`manstat_session_token\`, \`manstat_auth_role\`, \`manstat_user_id\`)
- **\`src/app/api/auth/me/route.ts\`**: ดึงข้อมูลผู้ใช้ปัจจุบันและซิงก์ระดับสิทธิ์ล่าสุดจากฐานข้อมูลแบบ Real-time
- **\`src/app/api/auth/logout/route.ts\`**: ล้างเซสชันและลบคุกกี้ทั้งหมดอย่างปลอดภัย
- **\`src/app/api/admin/staff/route.ts\`**: API บันทึก เพิ่ม แก้ไข และลบข้อมูลบุคลากร พร้อมบันทึกฟิลด์ \`accessLevel\` และ \`role\` ควบคู่กันลงฐานข้อมูล และบันทึก PDPA Audit Log

---

### 3. หมวดหน้าจอผู้ใช้งานและคอมโพเนนต์ (UI Pages & Components)
- **\`src/app/login/page.tsx\`**: หน้าจอเข้าสู่ระบบ (Login UI) รองรับ Remember Me
- **\`src/app/admin/page.tsx\`**: หน้าศูนย์ผู้ดูแลระบบ ประกอบด้วยตารางจัดการบุคลากร, Modal แก้ไขสิทธิ์ (\`Superuser\`, \`Admin\`, \`User\`), และการแสดง Badge ตามสิทธิ์จริง
- **\`src/app/page.tsx\`**: หน้าหลัก Dashboard ดึงสิทธิ์จาก \`/api/auth/me\` และแสดง/ซ่อนปุ่ม \`ศูนย์ผู้ดูแลระบบ\` ตามสิทธิ์ \`isAdminRole\`
- **\`src/components/navigation/UserProfileDropdown.tsx\`**: เมนูโปรไฟล์มุมขวาบน แสดงชื่อ-สกุล ตำแหน่ง รหัสบุคลากร และ Role Badge (\`ROOT\`, \`ADMIN\`, \`USER\`) พร้อมปุ่มออกจากระบบ
- **\`src/context/UserSettingsContext.tsx\`**: Context จัดการค่าตั้งส่วนบุคคล (Theme, View Mode, PDPA Citizen Masking) บันทึกทั้ง LocalStorage และคลาวด์
- **\`src/components/settings/UserSettingsModal.tsx\`**: Modal ตั้งค่าการใช้งานส่วนบุคคล
- **\`src/components/views/ViewStaffDirectory.tsx\`**: หน้าจอทะเบียนประวัติบุคลากร แสดงรายชื่อ ตำแหน่ง และข้อมูลบุคลากรทั้งหมด

---

### 4. หมวดฐานข้อมูลและโครงสร้างข้อมูล (Database & Types)
- **\`data/manstat_db.json\`**: ฐานข้อมูลจริงของระบบ เก็บข้อมูลบุคลากร (\`teachers\`), สิทธิ์การใช้งาน (\`accessLevel\`, \`role\`), และข้อมูลสถานศึกษา
- **\`src/lib/db/serverDb.ts\`**: เอนจินฐานข้อมูลฝั่งเซิร์ฟเวอร์ รองรับทั้ง Local ดิสก์ และ \`/tmp\` Store บน Serverless/Vercel (ป้องกัน EROFS)
- **\`src/lib/data/schoolData.ts\`**: Interface \`TeacherRecord\` และข้อมูลบุคลากรตั้งต้น
- **\`src/types/database.types.ts\`**: Type definitions ของระบบ (\`UserRole\`, \`StaffRole\`, \`Database\`)
- **\`scripts/test-rbac-e2e.ts\`**: สคริปต์ทดสอบระบบสิทธิ์แบบ End-to-End ครบทั้ง 4 กรณี
`;

fs.writeFileSync(path.join(stagingDir, 'README.md'), readmeContent, 'utf8');

// Target Zip files on Desktops
const onedriveDesktop = path.join(process.env.USERPROFILE, 'OneDrive', 'Desktop');
const localDesktop = path.join(process.env.USERPROFILE, 'Desktop');

const zipName = 'manstat_user_management_files.zip';

// Create zip using PowerShell Compress-Archive
console.log('Compressing files into zip archive...');
const tempZipPath = path.join(rootDir, zipName);
if (fs.existsSync(tempZipPath)) fs.unlinkSync(tempZipPath);

try {
  execSync(`powershell -Command "Compress-Archive -Path '${stagingDir}\\*' -DestinationPath '${tempZipPath}' -Force"`, { stdio: 'inherit' });
  
  if (fs.existsSync(onedriveDesktop)) {
    const dest1 = path.join(onedriveDesktop, zipName);
    fs.copyFileSync(tempZipPath, dest1);
    console.log(`Saved to OneDrive Desktop: ${dest1}`);
  }
  if (fs.existsSync(localDesktop) && localDesktop !== onedriveDesktop) {
    const dest2 = path.join(localDesktop, zipName);
    fs.copyFileSync(tempZipPath, dest2);
    console.log(`Saved to Local Desktop: ${dest2}`);
  }

  // Cleanup staging folder
  fs.rmSync(stagingDir, { recursive: true, force: true });
  console.log('Packaging complete!');
} catch (err) {
  console.error('Error compressing archive:', err);
}

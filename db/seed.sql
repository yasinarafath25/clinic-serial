-- Demo data: a fictional clinic and fictional doctors. Safe to run again (keeps existing rows).

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('clinic_name_bn', 'নিরাময় হেলথ কেয়ার'),
  ('clinic_name_en', 'Niramoy Health Care'),
  ('tagline_bn',     'লাইনে দাঁড়ানোর দিন শেষ — ঘরে বসেই ডাক্তারের সিরিয়াল নিন'),
  ('tagline_en',     'No more waiting in line — book your doctor''s serial from home'),
  ('address_bn',     'হাসপাতাল রোড, করিমগঞ্জ, কিশোরগঞ্জ'),
  ('address_en',     'Hospital Road, Karimganj, Kishoreganj'),
  ('phone',          '01700000000'),
  ('notice_bn',      'শুক্রবার চেম্বার বন্ধ থাকে। সিরিয়াল নম্বর ডাকার ১৫ মিনিট আগে চলে আসুন।'),
  ('notice_en',      'The chamber is closed on Fridays. Please arrive 15 minutes before your serial is called.');

INSERT OR IGNORE INTO doctors (id, name_bn, name_en, specialty_bn, specialty_en, degrees, fee, days, start_time, minutes_per_patient, daily_limit, room, sort) VALUES
  ('doc_medicine', 'ডা. মো. রফিকুল ইসলাম', 'Dr. Md. Rafiqul Islam', 'মেডিসিন বিশেষজ্ঞ', 'Medicine Specialist', 'MBBS, FCPS (Medicine)', 700, '0,1,2,3,4,6', '17:00', 10, 30, '101', 1),
  ('doc_gynae',    'ডা. নাসরিন সুলতানা', 'Dr. Nasrin Sultana', 'গাইনি ও প্রসূতি বিশেষজ্ঞ', 'Gynaecology & Obstetrics', 'MBBS, FCPS (Gynae & Obs)', 800, '0,2,4,6', '16:00', 12, 25, '102', 2),
  ('doc_child',    'ডা. তানভীর আহমেদ', 'Dr. Tanvir Ahmed', 'শিশু বিশেষজ্ঞ', 'Child Specialist (Paediatrics)', 'MBBS, DCH', 600, '0,1,2,3,4', '18:00', 8, 35, '103', 3),
  ('doc_skin',     'ডা. ফারহানা ইয়াসমিন', 'Dr. Farhana Yasmin', 'চর্ম ও যৌন রোগ বিশেষজ্ঞ', 'Skin & VD Specialist', 'MBBS, DDV', 600, '1,3,6', '15:00', 10, 25, '104', 4),
  ('doc_ortho',    'ডা. মাহমুদুল হাসান', 'Dr. Mahmudul Hasan', 'হাড় ও জোড়া বিশেষজ্ঞ', 'Orthopaedics', 'MBBS, MS (Orthopaedics)', 800, '1,3,6', '19:00', 12, 20, '105', 5);

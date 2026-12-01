// بيانات البراندات والموديلات والقطع.
// كل موديل له اسم إنجليزي (يُستعمل للبحث عن الصور) واسم عربي (يظهر للاعب)
// وسنة أول إنتاج وآخر سنة (0 = ما زال يُنتج).

class CarModel {
  final String brandKey;
  final String en;
  final String ar;
  final int from;
  final int to;
  final String? query; // بحث مخصص إذا كان الاسم في ويكيميديا مختلفًا
  const CarModel(this.brandKey, this.en, this.ar, this.from, this.to, {this.query});

  int get lastYear => to == 0 ? DateTime.now().year : to;
  String get id => '$brandKey/$en';
}

class Brand {
  final String key;
  final String en;
  final String ar;
  final List<CarModel> models;
  const Brand(this.key, this.en, this.ar, this.models);
}

CarModel _m(String b, String en, String ar, int from, [int to = 0, String? q]) =>
    CarModel(b, en, ar, from, to, query: q);

final List<Brand> brands = [
  Brand('toyota', 'Toyota', 'تويوتا', [
    _m('toyota', 'Camry', 'كامري', 1982),
    _m('toyota', 'Corolla', 'كورولا', 1966),
    _m('toyota', 'Land Cruiser', 'لاندكروزر', 1951),
    _m('toyota', 'Land Cruiser Prado', 'برادو', 1990),
    _m('toyota', 'Hilux', 'هايلكس', 1968),
    _m('toyota', 'Fortuner', 'فورتشنر', 2005),
    _m('toyota', 'Yaris', 'يارس', 1999),
    _m('toyota', 'Avalon', 'أفالون', 1994),
    _m('toyota', 'FJ Cruiser', 'إف جي كروزر', 2006, 2022),
    _m('toyota', 'RAV4', 'راف فور', 1994),
    _m('toyota', 'Supra', 'سوبرا', 1978),
    _m('toyota', 'Sequoia', 'سيكويا', 2000),
    _m('toyota', 'Tundra', 'تندرا', 1999),
    _m('toyota', 'Highlander', 'هايلاندر', 2000),
    _m('toyota', 'Hiace', 'هايس', 1967),
    _m('toyota', 'Crown', 'كراون', 1955),
  ]),
  Brand('lexus', 'Lexus', 'لكزس', [
    _m('lexus', 'LX', 'إل إكس', 1995, 0, 'Lexus LX'),
    _m('lexus', 'GX', 'جي إكس', 2002, 0, 'Lexus GX'),
    _m('lexus', 'ES', 'إي إس', 1989, 0, 'Lexus ES'),
    _m('lexus', 'LS', 'إل إس', 1989, 0, 'Lexus LS'),
    _m('lexus', 'RX', 'آر إكس', 1998, 0, 'Lexus RX'),
    _m('lexus', 'IS', 'آي إس', 1998, 0, 'Lexus IS'),
    _m('lexus', 'NX', 'إن إكس', 2014, 0, 'Lexus NX'),
    _m('lexus', 'LC', 'إل سي', 2017, 0, 'Lexus LC'),
  ]),
  Brand('nissan', 'Nissan', 'نيسان', [
    _m('nissan', 'Patrol', 'باترول', 1951),
    _m('nissan', 'Sunny', 'صني', 1966),
    _m('nissan', 'Altima', 'ألتيما', 1992),
    _m('nissan', 'Maxima', 'ماكسيما', 1981),
    _m('nissan', 'X-Trail', 'إكس تريل', 2000),
    _m('nissan', 'Pathfinder', 'باثفايندر', 1985),
    _m('nissan', 'Navara', 'نافارا', 1997),
    _m('nissan', 'GT-R', 'جي تي آر', 2007),
    _m('nissan', '370Z', '370 زد', 2009, 2020),
    _m('nissan', 'Armada', 'أرمادا', 2003),
    _m('nissan', 'Kicks', 'كيكس', 2016),
    _m('nissan', 'Sentra', 'سنترا', 1982),
  ]),
  Brand('infiniti', 'Infiniti', 'إنفينيتي', [
    _m('infiniti', 'QX80', 'كيو إكس 80', 2014, 0, 'Infiniti QX80'),
    _m('infiniti', 'QX56', 'كيو إكس 56', 2004, 2013, 'Infiniti QX56'),
    _m('infiniti', 'Q50', 'كيو 50', 2013, 0, 'Infiniti Q50'),
    _m('infiniti', 'FX', 'إف إكس', 2003, 2013, 'Infiniti FX'),
    _m('infiniti', 'G35', 'جي 35', 2002, 2007, 'Infiniti G35'),
  ]),
  Brand('gmc', 'GMC', 'جمس', [
    _m('gmc', 'Yukon', 'يوكن', 1992),
    _m('gmc', 'Sierra', 'سييرا', 1988),
    _m('gmc', 'Acadia', 'أكاديا', 2007),
    _m('gmc', 'Terrain', 'تيرين', 2010),
    _m('gmc', 'Savana', 'سافانا', 1996),
    _m('gmc', 'Hummer EV', 'همر الكهربائية', 2022),
  ]),
  Brand('chevrolet', 'Chevrolet', 'شفروليه', [
    _m('chevrolet', 'Tahoe', 'تاهو', 1995),
    _m('chevrolet', 'Suburban', 'سوبربان', 1935),
    _m('chevrolet', 'Silverado', 'سلفرادو', 1999),
    _m('chevrolet', 'Camaro', 'كمارو', 1967, 2024),
    _m('chevrolet', 'Corvette', 'كورفيت', 1953),
    _m('chevrolet', 'Caprice', 'كابريس', 1965),
    _m('chevrolet', 'Malibu', 'ماليبو', 1964),
    _m('chevrolet', 'Impala', 'إمبالا', 1958, 2020),
    _m('chevrolet', 'Lumina', 'لومينا', 1990, 2013),
    _m('chevrolet', 'Blazer', 'بليزر', 1969),
  ]),
  Brand('cadillac', 'Cadillac', 'كاديلاك', [
    _m('cadillac', 'Escalade', 'إسكاليد', 1999),
    _m('cadillac', 'CTS', 'سي تي إس', 2003, 2019, 'Cadillac CTS'),
    _m('cadillac', 'Fleetwood', 'فليتوود', 1950, 1996),
    _m('cadillac', 'DeVille', 'دي فيل', 1949, 2005),
  ]),
  Brand('ford', 'Ford', 'فورد', [
    _m('ford', 'Mustang', 'موستنج', 1964),
    _m('ford', 'F-150', 'إف 150', 1975),
    _m('ford', 'Expedition', 'إكسبديشن', 1997),
    _m('ford', 'Explorer', 'إكسبلورر', 1990),
    _m('ford', 'Raptor', 'رابتر', 2010, 0, 'Ford F-150 Raptor'),
    _m('ford', 'Bronco', 'برونكو', 1966),
    _m('ford', 'Taurus', 'تورس', 1986),
    _m('ford', 'Crown Victoria', 'كراون فكتوريا', 1992, 2011),
    _m('ford', 'Edge', 'إيدج', 2006),
  ]),
  Brand('dodge', 'Dodge', 'دودج', [
    _m('dodge', 'Charger', 'تشارجر', 1966),
    _m('dodge', 'Challenger', 'تشالنجر', 1970, 2023),
    _m('dodge', 'Durango', 'دورانجو', 1997),
    _m('dodge', 'Ram', 'رام', 1981, 0, 'Dodge Ram'),
    _m('dodge', 'Viper', 'فايبر', 1991, 2017),
  ]),
  Brand('jeep', 'Jeep', 'جيب', [
    _m('jeep', 'Wrangler', 'رانجلر', 1986),
    _m('jeep', 'Grand Cherokee', 'جراند شيروكي', 1992),
    _m('jeep', 'Cherokee', 'شيروكي', 1974),
    _m('jeep', 'Compass', 'كومباس', 2006),
    _m('jeep', 'Gladiator', 'جلادييتور', 2019),
  ]),
  Brand('hyundai', 'Hyundai', 'هيونداي', [
    _m('hyundai', 'Elantra', 'إلنترا', 1990),
    _m('hyundai', 'Sonata', 'سوناتا', 1985),
    _m('hyundai', 'Accent', 'أكسنت', 1994),
    _m('hyundai', 'Tucson', 'توسان', 2004),
    _m('hyundai', 'Santa Fe', 'سنتافي', 2000),
    _m('hyundai', 'Azera', 'أزيرا', 2005, 0, 'Hyundai Grandeur'),
    _m('hyundai', 'Palisade', 'باليسيد', 2018),
    _m('hyundai', 'Creta', 'كريتا', 2014),
  ]),
  Brand('kia', 'Kia', 'كيا', [
    _m('kia', 'Cerato', 'سيراتو', 2003, 0, 'Kia Cerato'),
    _m('kia', 'Optima', 'أوبتيما', 2000, 2020),
    _m('kia', 'Sportage', 'سبورتاج', 1993),
    _m('kia', 'Sorento', 'سورينتو', 2002),
    _m('kia', 'Pegas', 'بيجاس', 2019),
    _m('kia', 'Telluride', 'تيلورايد', 2019),
    _m('kia', 'Carnival', 'كرنفال', 1998),
    _m('kia', 'Rio', 'ريو', 1999),
    _m('kia', 'Stinger', 'ستينجر', 2017, 2023),
  ]),
  Brand('honda', 'Honda', 'هوندا', [
    _m('honda', 'Accord', 'أكورد', 1976),
    _m('honda', 'Civic', 'سيفيك', 1972),
    _m('honda', 'CR-V', 'سي آر في', 1995),
    _m('honda', 'Pilot', 'بايلوت', 2002),
    _m('honda', 'Odyssey', 'أوديسي', 1994),
  ]),
  Brand('mitsubishi', 'Mitsubishi', 'ميتسوبيشي', [
    _m('mitsubishi', 'Pajero', 'باجيرو', 1982),
    _m('mitsubishi', 'Lancer', 'لانسر', 1973, 2017),
    _m('mitsubishi', 'L200', 'إل 200', 1978, 0, 'Mitsubishi L200'),
    _m('mitsubishi', 'Outlander', 'أوتلاندر', 2001),
    _m('mitsubishi', 'Attrage', 'أتراج', 2012),
  ]),
  Brand('mercedes', 'Mercedes-Benz', 'مرسيدس', [
    _m('mercedes', 'G-Class', 'جي كلاس', 1979, 0, 'Mercedes-Benz G-Class'),
    _m('mercedes', 'S-Class', 'إس كلاس', 1972, 0, 'Mercedes-Benz S-Class'),
    _m('mercedes', 'E-Class', 'إي كلاس', 1993, 0, 'Mercedes-Benz E-Class'),
    _m('mercedes', 'C-Class', 'سي كلاس', 1993, 0, 'Mercedes-Benz C-Class'),
    _m('mercedes', 'GLE', 'جي إل إي', 2015, 0, 'Mercedes-Benz GLE'),
  ]),
  Brand('bmw', 'BMW', 'بي إم دبليو', [
    _m('bmw', '3 Series', 'الفئة الثالثة', 1975, 0, 'BMW 3 Series'),
    _m('bmw', '5 Series', 'الفئة الخامسة', 1972, 0, 'BMW 5 Series'),
    _m('bmw', '7 Series', 'الفئة السابعة', 1977, 0, 'BMW 7 Series'),
    _m('bmw', 'X5', 'إكس 5', 1999, 0, 'BMW X5'),
    _m('bmw', 'X6', 'إكس 6', 2008, 0, 'BMW X6'),
    _m('bmw', 'M3', 'إم 3', 1986, 0, 'BMW M3'),
  ]),
  Brand('landrover', 'Land Rover', 'لاند روفر', [
    _m('landrover', 'Range Rover', 'رنج روفر', 1970, 0, 'Range Rover'),
    _m('landrover', 'Range Rover Sport', 'رنج روفر سبورت', 2005, 0, 'Range Rover Sport'),
    _m('landrover', 'Defender', 'ديفندر', 1983, 0, 'Land Rover Defender'),
    _m('landrover', 'Discovery', 'ديسكفري', 1989, 0, 'Land Rover Discovery'),
  ]),
  Brand('mazda', 'Mazda', 'مازدا', [
    _m('mazda', 'Mazda6', 'مازدا 6', 2002, 0, 'Mazda6'),
    _m('mazda', 'Mazda3', 'مازدا 3', 2003, 0, 'Mazda3'),
    _m('mazda', 'CX-9', 'سي إكس 9', 2006, 2023, 'Mazda CX-9'),
    _m('mazda', 'MX-5', 'إم إكس 5', 1989, 0, 'Mazda MX-5'),
    _m('mazda', 'RX-7', 'آر إكس 7', 1978, 2002, 'Mazda RX-7'),
  ]),
  Brand('changan', 'Changan', 'شانجان', [
    _m('changan', 'CS35', 'سي إس 35', 2012, 0, 'Changan CS35'),
    _m('changan', 'CS75', 'سي إس 75', 2013, 0, 'Changan CS75'),
    _m('changan', 'CS85', 'سي إس 85', 2019, 0, 'Changan CS85'),
    _m('changan', 'Eado', 'إيدو', 2012, 0, 'Changan Eado'),
  ]),
  Brand('mg', 'MG', 'إم جي', [
    _m('mg', 'MG5', 'إم جي 5', 2012, 0, 'MG5'),
    _m('mg', 'ZS', 'زد إس', 2017, 0, 'MG ZS'),
    _m('mg', 'HS', 'إتش إس', 2018, 0, 'MG HS'),
    _m('mg', 'RX5', 'آر إكس 5', 2016, 0, 'MG RX5'),
  ]),
];

Brand brandOf(CarModel m) => brands.firstWhere((b) => b.key == m.brandKey);

/// قطع السيارات: الاسم العربي + كلمات البحث في ويكيميديا.
class CarPart {
  final String ar;
  final String query;
  final String hint;
  const CarPart(this.ar, this.query, this.hint);
}

const List<CarPart> parts = [
  CarPart('شمعة الاحتراق (البوجي)', 'spark plug', 'تولّد شرارة تشعل الوقود'),
  CarPart('الدينمو (المولّد)', 'alternator', 'يشحن البطارية أثناء دوران المحرك'),
  CarPart('الرديتر', 'car radiator', 'يبرّد ماء المحرك'),
  CarPart('التيربو', 'turbocharger', 'يضغط الهواء ليزيد القوة'),
  CarPart('قرص الفرامل (الهوب)', 'brake disc', 'قرص يدور مع الكفر'),
  CarPart('كليبر الفرامل', 'brake caliper', 'يمسك قرص الفرامل'),
  CarPart('المساعد (الصدمات)', 'shock absorber', 'يمتص المطبات'),
  CarPart('فلتر الزيت', 'oil filter', 'ينظف زيت المحرك'),
  CarPart('فلتر الهواء', 'air filter car', 'ينظف الهواء الداخل للمحرك'),
  CarPart('البطارية', 'car battery', 'تمد السيارة بالكهرباء وهي متوقفة'),
  CarPart('الكربريتر', 'carburetor', 'يخلط الوقود والهواء في السيارات القديمة'),
  CarPart('البستم (المكبس)', 'piston engine', 'يتحرك صعودًا وهبوطًا داخل الأسطوانة'),
  CarPart('عمود الكرنك (الكرنك)', 'crankshaft', 'يحوّل حركة البساتم إلى دوران'),
  CarPart('الدبرياج (الكلتش)', 'clutch disc', 'يفصل المحرك عن ناقل الحركة'),
  CarPart('بخاخ الوقود (البخاخ)', 'fuel injector', 'يرش الوقود داخل المحرك'),
  CarPart('السلف (المارش)', 'starter motor', 'يدير المحرك عند التشغيل'),
  CarPart('الشكمان (العادم)', 'exhaust muffler', 'يخفف صوت العادم'),
  CarPart('الجنط', 'alloy wheel', 'يُركَّب عليه الإطار'),
  CarPart('الشمعة الأمامية (الليت)', 'car headlight', 'تنير الطريق ليلًا'),
  CarPart('المراية الجانبية', 'car side mirror', 'ترى من خلالها ما خلفك'),
  CarPart('الدركسون (المقود)', 'steering wheel', 'تُوجَّه به السيارة'),
  CarPart('عصا القير', 'gear stick', 'تُبدَّل بها السرعات'),
  CarPart('العدّاد (الطبلون)', 'car instrument cluster', 'يعرض السرعة والدورات'),
  CarPart('الشبك الأمامي', 'car grille', 'في واجهة السيارة أمام الرديتر'),
  CarPart('الكفر (الإطار)', 'car tire tread', 'المطاط الذي يلامس الأرض'),
  CarPart('المساحات', 'windscreen wiper', 'تمسح الزجاج عند المطر'),
  CarPart('الدفرنس', 'differential gear', 'يجعل العجلات تدور بسرعات مختلفة'),
  CarPart('رأس المحرك (السلندر)', 'cylinder head', 'أعلى المحرك وفيه الصمامات'),
  CarPart('سير التايمن', 'timing belt', 'ينظّم فتح الصمامات'),
  CarPart('الطرمبة (مضخة الماء)', 'water pump car', 'تدفع ماء التبريد في المحرك'),
];

// ملف مولَّد: الصور مختارة يدويًا من ويكيميديا كومنز وراجعتُها صورةً صورة.
// كل جيل له سنوات إنتاجه، والصورة مأخوذة من تصنيف ذلك الجيل نفسه.

class Gen {
  final String code;
  final int from;
  final int to;
  final List<String> images;
  const Gen(this.code, this.from, this.to, this.images);
}

class CarModel {
  final String brandKey;
  final String en;
  final String ar;
  final List<Gen> gens;
  const CarModel(this.brandKey, this.en, this.ar, this.gens);
  String get id => '$brandKey/$en';
  int get from => gens.map((g) => g.from).reduce((a, b) => a < b ? a : b);
  int get lastYear => gens.map((g) => g.to).reduce((a, b) => a > b ? a : b);
}

class Brand {
  final String key;
  final String en;
  final String ar;
  final List<CarModel> models;
  const Brand(this.key, this.en, this.ar, this.models);
}

class CarPart {
  final String ar;
  final String hint;
  final List<String> images;
  const CarPart(this.ar, this.hint, this.images);
}

Brand brandOf(CarModel m) => brands.firstWhere((b) => b.key == m.brandKey);

const List<Brand> brands = [
  Brand('toyota', 'Toyota', 'تويوتا', [
    CarModel('toyota', 'Camry', 'كامري', [
      Gen('XV40', 2006, 2011, ['2006_Toyota_Camry_3.5_Q_V6_in_White_Pearl,_front_left.jpg', '2007_Toyota_Camry_(XV40)_2.4_V_(front),_West_Surabaya.jpg', '2007_Toyota_Camry_(XV40)_2.4_V_(side),_West_Surabaya.jpg', 'Toyota_Camry_(sixth_generation)_(front),_Serdang.jpg']),
      Gen('XV50', 2011, 2017, ['Toyota_Camry_(XV50)_(front),_Jakarta.jpg', 'Toyota_Camry_2.5Q,_XV50_front_view.jpg', 'Toyota_Camry_Hong_Kong_front_view_(January_22,_2025).jpg', '2016_Toyota_Camry_Exclusive_white_front.jpg']),
      Gen('XV70', 2017, 2024, ['2021_Toyota_Camry_GR_Sport_front.jpg', '2021_Toyota_Camry_GR_Sport_white_front.jpg', 'Toyota_XV70_Camry_in_Central,_Hong_Kong_(Front).jpg', '2020_Toyota_Camry_S-Edition_front.jpg', '2018_Toyota_Camry_LE_front_6.13.18.jpg']),
      Gen('XV80', 2024, 2026, ['2025_Toyota_Camry_Hybrid_LE_in_Celestial_Silver_Metallic,_front_left.jpg', '2025_Toyota_Camry_Hybrid_XSE_(United_States)_front_view.png', '2025_Toyota_Camry_LE,_front_left,_05-24-2025.jpg', '2025_Toyota_Camry_LE,_front_left.jpg']),
    ]),
    CarModel('toyota', 'Corolla', 'كورولا', [
      Gen('E140', 2006, 2013, ['2009_Toyota_Corolla_CE_Convenience_Package_in_Classic_Silver_Metallic,_front_left,_2024-05-28.jpg', '2009_Toyota_Corolla_CE_Convenience_Package_in_Classic_Silver_Metallic,_front_left.jpg', '2009_Toyota_Corolla_CE_in_Black_Sand_Pearl,_Front_Left,_04-17-2022.jpg', '2010_Toyota_Corolla_CE_Convenience_Package_in_Desert_Sand_Mica,_Front_Left,_2024-03-12.jpg']),
      Gen('E170', 2013, 2019, ['2014_Toyota_Corolla_1.8_LE_(ZRE172),_front_left.jpg', '2014_Toyota_Corolla_E160_New_York_USA_22-01-2014_front.png', '2014_Toyota_Corolla_LE_Upgrade_Package_in_Slate_Metallic,_Front_Right,_06-29-2023.jpg', '2014_Toyota_Corolla_LE,_Front_Left,_04-07-2020.jpg']),
      Gen('E210', 2018, 2026, ['2021_Toyota_Corolla_Touring_Sports_TREK_Hybrid_1.8_Front.jpg', '2019_Toyota_Corolla_front_(cropped).jpg', '2019_Toyota_Corolla_XSE_(MZEA12L)_in_Blue_Flame,_front_left.jpg', '2019_Toyota_Corolla,_Front_Left,_09-17-2020_(cropped).jpg']),
    ]),
    CarModel('toyota', 'Land Cruiser', 'لاندكروزر', [
      Gen('J80', 1990, 1997, ['JASDF_support_vehicle(TOYOTA_Land_Cruiser,_45-3553)_left_front_view_at_Komatsu_Air_Base_September_17,_2018.jpg', 'Toyota_Land_Cruiser_front_20071004.jpg', '1993_Toyota_Land_Cruiser_Customwagon_(80)_4.2_TD_VX_Commercial_front.jpg', '1996_Toyota_Land_Cruiser_80_4.2_VX_in_Dark_Emerald_Pearl,_front_right.jpg']),
      Gen('J100', 1998, 2007, ['JASDF_Toyota_Land_Cruiser(45-3685)_left_front_view_at_Hamamatsu_Air_Base_October_20,_2019.jpg', 'JASDF_Toyota_Land_Cruiser(45-3685)_left_side_view_at_Hamamatsu_Air_Base_October_20,_2019.jpg', 'Toyota_Land_Cruiser_100_50th_Anniversary_front.JPG']),
      Gen('J200', 2007, 2021, ['2012_Rida_397920_front.jpg', '2018_Toyota_Land_Cruiser_200_Executive_Lounge_white_front.jpg', '2018_Toyota_Land_Cruiser_200_Executive_Lounge_white_side.jpg', '2019_Toyota_Land_Cruiser_200_Executive_Lounge_left.jpg']),
      Gen('J300', 2021, 2026, ['2021_Toyota_Land_Cruiser_300_(Russia)_front_view.jpg', 'Toyota_LAND_CRUISER_AX_(3BA-VJA300W-GNUAZ)_front.jpg', '2022_Toyota_Land_Cruiser_GR_Sport_front.jpg', '2023_Toyota_Land_Cruiser_J300_3.4_GR_Sport_V6_Twin_Turbo_in_Attitude_Black_Mica,_front_left,_05-24-2024.jpg', 'Toyota_LAND_CRUISER_3.3_DIESEL_GR_SPORT_(3DA-FJA300W-GMUSY)_front.jpg']),
    ]),
    CarModel('toyota', 'Land Cruiser Prado', 'برادو', [
      Gen('J90', 1996, 2002, ['1997_Toyota_Land_Cruiser_Prado_90_GX,_front_right,_06-30-2024.jpg', '1998_Toyota_Land_Cruiser_Prado_VX_in_Sterling_Silver_(GCC),_front_right.jpg', 'Toyota_Land_Cruiser_Prado_(second_generation)_(front),_Serdang.jpg', '1996_Toyota_Land_Cruiser-Prado_01.jpg', '1996-1999_Toyota_Land_Cruiser_Prado_(VZJ95R)_GXL_5-door_wagon_(2007-10-03).jpg']),
      Gen('J120', 2002, 2009, ['2002_Toyota_Land_Cruiser-Prado_01.jpg', '2002_Toyota_Land_Cruiser-Prado_02.jpg']),
      Gen('J150', 2009, 2023, ['2013-2017_Toyota_Land_Cruiser_Prado_(front).jpg', '2016_Toyota_Land_Cruiser_Prado_3dr_TX-L_in_Super_White_II,_front_right.jpg', '-10-10_at_20.25.39.jpg']),
      Gen('J250', 2023, 2026, ['2024_Toyota_Land_Cruiser_Prado_2.4_Turbo_in_Avant_Garde_Bronze,_front_left.jpg', '2025_Toyota_Land_Cruiser_Prado_2.4_TXL_(Colombia)_front_view.png', '2025_Toyota_Land_Cruiser_Prado_250_2.4_Turbo_in_White_Pearl_Mica,_front_left.jpg', 'J25-Front.jpg']),
    ]),
    CarModel('toyota', 'Hilux', 'هايلكس', [
      Gen('AN10/AN20/AN30', 2004, 2015, ['2005_Toyota_Hilux_Vigo_D-4D_3.0_Front.jpg', 'Toyota_Hilux_(eighth_generation)_(front),_Serdang.jpg']),
      Gen('AN120/AN130', 2015, 2026, ['2015_Toyota_Hilux_2.4_E_4x2_in_Super_White_II,_front_right,_06-01-2024.jpg', '2015_Toyota_Hilux_Revo_Smart_Cab_Prerunner_2.4_G_Front.jpg', '2016_Toyota_HiLux_Invincible_D-4D_4WD_2.4_Front.jpg', '2016_Toyota_HiLux_Invincible_D-4D_4WD_2.4_Side.jpg', '2017_Toyota_Hilux_Invincible_X_D-4D_4WD_2.4_Front.jpg']),
    ]),
    CarModel('toyota', 'Fortuner', 'فورتشنر', [
      Gen('AN50/AN60', 2005, 2015, ['2007_Toyota_Fortuner_2.7_G_4x2_in_Grayish_Brown_Metallic,_front_right.jpg', 'Toyota_Fortuner_(first_generation)_(front),_Serdang.jpg', '2008-2010_Toyota_Fortuner,_first_generation,_front_view.jpg']),
      Gen('AN150/AN160', 2015, 2026, ['2016_Toyota_Fortuner_(frontview).jpg', '2016_Toyota_Fortuner_VRZ_(front),_West_Surabaya.jpg', '2018_Toyota_Fortuner_TRD_Sportivo_looking_from_front.jpg']),
    ]),
    CarModel('toyota', 'Supra', 'سوبرا', [
      Gen('A70', 1986, 1993, ['1989_Toyota_Supra_in_White,_front_left,_2025-05-12.jpg', '1989_Toyota_Supra,_Front_Right,_06-20-2021.jpg', '1991_Toyota_Supra_Turbo_Automatic_3.0_Front.jpg', 'Toyota_Supra_front_20071102.jpg', 'Toyota,_Kirkcudbright_-_geograph.org.uk_-_7267926.jpg']),
      Gen('A80', 1993, 2002, ['Black_Toyota_Supra_Mark_IV_side.JPG', '1996_Toyota_Supra_A80_(front).jpg', 'Toyota_Supra_(A80)_front.JPG', 'Toyota_Supra_A80_Turbo_yellow,_front_left,_01-27-2024.jpg']),
      Gen('J29', 2019, 2026, ['2019_Toyota_Supra_Pro_Automatic_3.0_Front.jpg', '2020_Toyota_GR_Supra_3.0_Turbo_in_Prominence_Red,_front_right.jpg', '2020_Toyota_Supra_front_in_red_NYIAS_2019.jpg', '2020_Toyota_Supra_front_NYIAS_2019.jpg', '2021_Toyota_GR_Supra_3.0_front.jpg']),
    ]),
    CarModel('toyota', 'Avalon', 'أفالون', [
      Gen('XX30', 2005, 2012, ['2008_Toyota_Avalon_XLS_in_Blizzard_Pearl,_Front_Right,_04-24-2022.jpg', '2008_Toyota_Avalon_XLS_in_Blizzard_Pearl,_Front_Right.jpg', '\'05-\'07_Toyota_Avalon_&_\'00-\'02_Hyundai_Accent_Sedan.jpg']),
      Gen('XX40', 2012, 2018, ['2013_Toyota_Avalon_XLE_in_Magnetic_Grey_Metallic,_front_left,_2024-11-20.jpg', '2013_Toyota_Avalon_XLE_in_Sizzling_Crimson_Mica,_front_right,_2025-05-21.jpg', '2014_Toyota_Avalon_XLE_Touring_in_Blizzard_Pearl,_Front_Right,_08-02-2022.jpg', '2014_Toyota_Avalon_XLE_Touring_in_Blizzard_Pearl,_Front_Right.jpg', '2014_Toyota_Avalon_XLE,_front.jpg']),
      Gen('XX50', 2018, 2022, ['2019_Toyota_Avalon_Touring_front_4.2.18.jpg', '2019_Toyota_Avalon_XSE_in_Ruby_Flare_Pearl,_Front_Right,_09-05-2022.jpg', '2020_Toyota_Avalon_Limited,_front_6.13.21.jpg', '2020_Toyota_Avalon_XSE,_front_left,_07-09-2023.jpg', '2020_Toyota_Avalon_XSE,_front_left.jpg']),
    ]),
    CarModel('toyota', 'Yaris', 'يارس', [
      Gen('XP90', 2005, 2011, ['2008_Toyota_Yaris_TR_1.3_Front.jpg', '2009_NCP91_Toyota_Yaris_S_5dr_US_front.jpg', '2009_Toyota_Yaris_TR_VVTi_-_1329cc_1.3_(100PS)_Petrol_-_Chilli_Red_-_02-2024,_Front.jpg', '2010_Toyota_Yaris_(front),_West_Surabaya.jpg', '2011_Toyota_Yaris_1.5_E_(front_left),_East_Surabaya_(cropped).jpg']),
      Gen('XP130', 2011, 2020, ['2015_Toyota_Yaris_LE_in_Blue_Streak_Metallic,_Front_Left,_08-06-2022.jpg', '2017_Toyota_Yaris_LE,_Front_Right,_07-01-2021.jpg', 'Toyota_Yaris_1.33_Dual_VVT-i_Comfort_(XP130,_Facelift)_–_Frontansicht,_17._August_2014,_Düsseldorf.jpg', '2017_Toyota_Yaris_1.5_facelift_Front.jpg']),
      Gen('XP150', 2013, 2022, ['2014_Toyota_Yaris_(XP150)_1.5_TRD_Sportivo_(front),_Purwokerto.jpg', '2016_Toyota_Yaris_1.5_TRD_Sportivo_(front),_Ciater,_Subang.jpg', '2016_Toyota_Yaris_1.5_TRD_Sportivo_(side),_Ciater,_Subang.jpg']),
    ]),
  ]),
  Brand('lexus', 'Lexus', 'لكزس', [
    CarModel('lexus', 'LX', 'إل إكس', [
      Gen('J100', 1998, 2007, ['2000_Lexus_LX_470,_front_right,_03-08-2024.jpg', 'Lexus_LX_470_UZJ100,_front_right,_05-24-2024.jpg', 'Lexus_LX470_white_side.jpg', 'Lexus_LX470(Front).JPG', '2005_Lexus_LX470_in_Black_Onyx,_Front_Left,_08-13-2023.jpg']),
      Gen('J200', 2007, 2021, ['2008_Lexus_LX_570_URJ200,_front_right,_05-05-2024.jpg', 'Lexus_LX_570_20090620_front.JPG', 'Lexus_LX_570_URJ200_Black_Onyx_-_front_01.jpg', 'Lexus_LX_570_URJ200_Black_Onyx_-_front.jpg', '2018_Lexus_LX_570_(facelift),_front_3.24.23.jpg']),
      Gen('J310', 2021, 2026, ['2023_Lexus_LX_600,_front_6.13.24.jpg', 'Lexus_LX_600_"EXECUTIVE"_(3BA-VJA310W-GKULZ)_front.jpg', 'Lexus_LX_600_VJA310_Sonic_Quartz_-_front.jpg']),
    ]),
    CarModel('lexus', 'ES', 'إي إس', [
      Gen('XV40', 2006, 2012, ['2007_Lexus_ES350,_Front_Left,_05-18-2020.jpg', '2008_Lexus_ES350_in_Black,_right_side_(Forest_Hills).jpg', 'LEXUS_ES_(XV40)_China_(2).jpg', 'LEXUS_ES_240_(XV40)_China_(10).jpg']),
      Gen('XV60', 2012, 2018, ['201x_Lexus_ES_(XV60)_250_4-door_sedan_(01)_(33832339030).jpg', '201x_Lexus_ES_(XV60)_250_4-door_sedan_(02)_(33374444964).jpg']),
      Gen('XZ10', 2018, 2025, ['Lexus_ES_BGV-8966_right_side_on_Xinsheng_South_Road_20200809.jpg', 'Lexus_ES_200_(front)_24_September_2024.jpg', '2022_Lexus_ES_1.jpg', '2024_Lexus_ES_in_Sunlit_Green.jpg', '2024_Lexus_ES_Sedan.jpg']),
    ]),
    CarModel('lexus', 'LS', 'إل إس', [
      Gen('XF50', 2017, 2026, ['2018_Lexus_LS_500_front_2.22.19.jpg', '2018_Lexus_LS500_front_4.2.18.jpg', '2019_Lexus_LS_500_AWD_beige,_front_Hagerty_6.1.19.jpg', '2019_Lexus_LS500_AWD_F-Sport_front_NYIAS_2019.jpg', '2020_Lexus_LS500_F_Sport_4WD_in_White_Nova_Glass_Flakes,_front_right.jpg']),
    ]),
    CarModel('lexus', 'RX', 'آر إكس', [
      Gen('AL10', 2008, 2015, ['Lexus_RX_270_(front),_November_7,_2024.jpg', '2013_Lexus_RX350,_Front_Left,_09-14-2020.jpg', '2015_Lexus_RX_350,_front_right,_08-12-2026.jpg', 'Lexus_RX_350_front_Poznan_2011.jpg', 'Lexus_RX350_III_20090529_front.JPG']),
      Gen('AL20', 2015, 2022, ['2016_Lexus_RX_200t_front_view.jpg', 'Lexus_RX200t_F_SPORT_(4th_generation_prototype)_front.JPG', 'Lexus_RX_300_(front)_24_September_2024.jpg', 'Lexus_RX300_AWD"version_L"_(DBA-AGL25W-AWTGZ(L))_front.jpg', '2016_Lexus_RX350,_Front_Left,_04-05-2021.jpg']),
      Gen('ALA10', 2022, 2026, ['2023_Denver_Auto_Show_Lexus_RX_front_quarter.jpg', '2023_Lexus_RX_350_(front)_(2).jpg', '2023_Lexus_RX_350_(front).jpg', '2023_Lexus_RX_350_Executive_Package_in_Iridium,_Front_Left,_01-16-2023.jpg']),
    ]),
    CarModel('lexus', 'GX', 'جي إكس', [
      Gen('J120', 2002, 2009, ['2004_Lexus_GX_470_in_Silver,_front_left_(Valhalla).jpg', '\'08_Lexus_GX_470_(Montreal).jpg', '07_Lexus_GX_470_Base.jpg']),
      Gen('J150', 2009, 2023, ['2010_Lexus_GX_460_Starfire_side1.jpg', '2010_Lexus_GX_460,_front_5.1.23.jpg', '2010_Lexus_GX_in_Starfire_Pearl,_side.jpg', '2014_Lexus_GX460_Premium,_Front_Right,_04-05-2021.jpg', '2015_Lexus_GX460,_Front_Left,_11-21-2021.jpg']),
      Gen('J250', 2023, 2026, ['2024_Lexus_GX_550_(United_States)_front_view.jpg', '2024_Lexus_GX_550_Luxury+,_front_12.8.24.jpg', '2024_Lexus_GX_550_Overtrail_(United_States)_front_view_01.jpg', '2025_Lexus_GX_550_Premium+_in_Incognito,_front_left.jpg']),
    ]),
  ]),
  Brand('nissan', 'Nissan', 'نيسان', [
    CarModel('nissan', 'Patrol', 'باترول', [
      Gen('Y60', 1987, 1997, ['"MAZLÍK"_-_panoramio.jpg']),
      Gen('Y61', 1997, 2016, ['2012_Nissan_Patrol_3.0_Super_Safari_4XPRO_in_Polar_White,_front_right.jpg', 'Nissan_Patrol_front_20080227.jpg', 'Nissan_Patrol_KH-WTY61_3.0Di_AT_Polar_White_-_front.jpg']),
      Gen('Y62', 2010, 2024, ['Nissan_PATROL_(Y62)_front.JPG', 'Nissan_Patrol_Sixth_generation_Front.jpg', '2018_Nissan_Patrol_Nismo_(front).jpg']),
      Gen('Y63', 2024, 2026, ['Nissan_Patrol_Y63_3.5_V6T_LE_Granite_Black_-_front.jpg', 'MIAS_2025_-_Nissan_Patrol_Y63_LE_V6T_01.jpg', 'MIAS_2025_-_Nissan_Patrol_Y63_LE_V6T_02.jpg']),
    ]),
    CarModel('nissan', 'Sunny', 'صني', [
      Gen('N17', 2011, 2019, ['2011_Nissan_Sunny_(front).jpg', 'Nissan_Sunny_XL_sedan,_front_view.jpg', 'NISSAN_SUNNY_(N17)_China_(10).jpg', 'NISSAN_SUNNY_(N17)_China_(11).jpg', 'NISSAN_SUNNY_(N17)_China_(12).jpg']),
      Gen('N18', 2019, 2026, ['2020_Nissan_Almera_Turbo_VLT_front_view_(Malaysia)_02.png', '2020_Nissan_Almera_VLT_Turbo_front_view_(Malaysia)_01.png', '2021_Nissan_Almera_1.0_Turbo_white_front_view_in_Brunei.jpg', '2019_Nissan_Almera_1.0L_Turbo_VL.jpg']),
    ]),
    CarModel('nissan', 'Altima', 'ألتيما', [
      Gen('L32', 2006, 2012, ['2007_Nissan_Altima_2.5_S_in_Radiant_Silver,_front_right,_07-04-2026.jpg', '2007_Nissan_Altima_2.5S_in_Super_Black,_Front_Left,_05-08-2022.jpg', '2007_Nissan_Altima_3.5_SE_in_Pebble_Beach_Metallic,_Front_Left,_05-06-2023.jpg', '2008_Nissan_Altima_2.5_S_in_Silver_Mist,_Front_Left,_2021-05-19.jpg', '2008_Nissan_Altima_2.5_S,_front_left,_08-07-2022.jpg']),
      Gen('L33', 2012, 2018, ['2014_Nissan_Altima_2.5_SV_in_Pearl_White,_front_right.jpg', '2015_Nissan_Altima_in_Java_Metallic,_front_left,_10-11-2025.jpg', '2016_Nissan_Altima_SV,_Front_Left,_03-26-2021.jpg', '2017_Nissan_Altima_(US)_front_(2)_3.16.18.jpg', '2017_Nissan_Altima_(US)_front_3.16.18.jpg']),
      Gen('L34', 2018, 2026, ['2019_Nissan_Altima_front_12.24.18.jpg', '2019_Nissan_Altima_Platinum_(6th_Gen)_(2)_front_4.2.18.jpg', '2019_Nissan_Altima_Platinum_(6th_Gen)_front_4.2.18.jpg', '2019_Nissan_Altima_Platinum_AWD_Edition_One_in_Scarlet_Ember_Tintcoat,_Front_Left,_01-30-2022.jpg', '2019_Nissan_Altima_SL_2.5L_front_(2)_3.22.19.jpg']),
    ]),
    CarModel('nissan', 'Maxima', 'ماكسيما', [
      Gen('A35', 2008, 2015, ['2009_Nissan_Maxima_S,_Front_Left,_01-02-2021.jpg', '\'09_Nissan_Maxima.JPG', '\'12_Nissan_Maxima_(MIAS_\'12).JPG', '09_Nissan_Maxima.jpg']),
      Gen('A36', 2015, 2023, ['2016_Nissan_Maxima_SL,_Front_Right,_06-21-2020.jpg', '2016_Nissan_Maxima_SR,_Forged_Bronze,_front_right.jpg', '2017_Nissan_Maxima_front_(2)_3.25.18.jpg', '2017_Nissan_Maxima_SL,_front_8.25.19.jpg']),
    ]),
    CarModel('nissan', 'X-Trail', 'إكس تريل', [
      Gen('T31', 2007, 2013, ['2014_Nissan_X-Trail_2.5_Xt_(front),_Kediri.jpg', 'Nissan_X-Trail_2.0_dCi_4x4_(T31)_–_Frontansicht,_5._Mai_2012,_Düsseldorf.jpg']),
      Gen('T32', 2013, 2021, ['18_Nissan_X-Trail_front.jpg', '2017_Nissan_X-Trail_Tekna_DCi_4X4_CVT_2.0_facelift_Front.jpg', '2017_Nissan_X-Trail_Tekna_Dig-T_facelift_1.6_Front.jpg', '2020_Nissan_X-Trail_VL_facelift_(front),_West_Surabaya.jpg', 'JASDF_Nissan_X-Trail_(45-4480)_front_view_at_Hamamatsu_Air_Base_October_23,_2022.jpg']),
      Gen('T33', 2021, 2026, ['2023_Nissan_X-Trail_Acenta_Premium_DIG-T_-_1497cc_1.5_(163PS)_Petrol_-_Gun_Metallic_-_02-2024,_Front.jpg', '2023_Nissan_X-Trail_Ti_front.jpg', 'Nissan_X-Trail_(front),_Nissan_Gallery_Global_HQ,_2021.jpg', 'Nissan_X-Trail_(left-front),_Nissan_Gallery_Global_HQ,_2021.jpg', 'Nissan_X-Trail_(T33)_G_e-4ORCE_(front_three-quarter_view)_at_LaLaport_Kadoma.jpg']),
    ]),
    CarModel('nissan', 'Pathfinder', 'باثفايندر', [
      Gen('R51', 2004, 2012, ['2010_Nissan_Pathfinder_Tekna_DCi_188_2.5_Front.jpg', '2012_Nissan_Pathfinder_S_in_Super_Black_Metallic,_Front_Right,_04-03-2022.jpg', '2012_Nissan_Pathfinder,_Front_Left,_09-06-2020.jpg']),
      Gen('R52', 2012, 2021, ['2019_Nissan_Pathfinder,_Front_Right,_09-20-2020.jpg', '2019_Nissan_Pathfinder_SL_4WD_Rock_Creek,_front_left.jpg', '2019_Nissan_Pathfinder_SV_Rock_Creek_in_Pearl_White,_front_left,_2026-10-27.jpg', '\'13_Nissan_Pathfinder.JPG', '\'17_Nissan_Pathfinder_(MIAS_\'17).jpg']),
      Gen('R53', 2021, 2026, ['2022_Nissan_Pathfinder_SL_4WD_(United_States)_front_view.png', '2022_Nissan_Pathfinder_SV_in_Pearl_White,_front_right,_12-11-2021.jpg', '2022_Nissan_Pathfinder_SV_in_Super_Black,_Front_Left,_03-22-2022.jpg', '2022_Nissan_Pathfinder_SV,_front_6.2.22.jpg', '2023_Nissan_Pathfinder_Platinum_4WD_in_Baja_Storm_Metallic,_front_left.jpg']),
    ]),
  ]),
  Brand('infiniti', 'Infiniti', 'إنفينيتي', [
    CarModel('infiniti', 'QX80', 'كيو إكس 80', [
      Gen('Z62', 2010, 2024, ['\'14_Infiniti_QX80_--_Front_(MIAS_\'14).jpg', '2016_Infiniti_QX80_5.6L_front_4.18.19.jpg', '2017_Infiniti_QX80_5.6L_front_6.24.18.jpg', '2018_Infiniti_QX80_front_4.2.18.jpg', '2018_Infiniti_QX80_front_7.28.18.jpg']),
      Gen('Z63', 2024, 2026, ['Infiniti_QX80_Autograph_(Z63)_front.jpg', '2025_Infiniti_QX80_au_salon_international_de_l\'auto_de_Montréal_2025.jpg', '2026_Infiniti_QX80_au_SIAM_2026.JPG', '2026_Infiniti_QX80_Fairview_Pointe-Claire.jpeg']),
    ]),
    CarModel('infiniti', 'FX', 'إف إكس', [
      Gen('S50', 2003, 2008, ['2008_Infiniti_FX35,_Front_Right,_03-02-2021.jpg', 'Infiniti_FX_front.JPG', 'Infiniti_FX35_(S50)_beige_front.jpg', '\'06-\'08_Infiniti_FX_(Orange_Julep).jpg']),
      Gen('S51', 2008, 2013, ['\'09_Infiniti_FX50_S_(Front,_MIAS).JPG', '\'13_Infiniti_FX37_--_Front.jpg', 'Infiniti_FX30d_front_20101009.jpg', 'Infiniti_FX30d_S_(S51)_–_Frontansicht_(1),_12._März_2011,_Düsseldorf.jpg', 'Infiniti_FX30d_S_(S51)_–_Frontansicht,_12._März_2011,_Düsseldorf.jpg']),
    ]),
  ]),
  Brand('gmc', 'GMC', 'جمس', [
    CarModel('gmc', 'Yukon', 'يوكن', [
      Gen('GMT820', 2000, 2006, ['2002_GMC_Yukon_(51445789559).jpg', '2003_GMC_Yukon_(24818149601).jpg', '2004_GMC_Yukon.jpg']),
      Gen('GMT922', 2007, 2014, ['2007_GMC_Yukon_Denali_in_Summit_White,_Front_Right,_2024-03-09.jpg', '\'07_GMC_Yukon.jpg', '\'10_GMC_Yukon_SLT.jpg']),
      Gen('GMTK2UG', 2015, 2020, ['2020_GMC_Yukon_SLT_4WD_in_silver,_front_left.jpg', 'Side_View_-_2015_GMC_Yukon_Denali_(14510853803).jpg']),
      Gen('GMTT1UG', 2021, 2026, ['2021_GMC_Yukon_Denali_in_Hunter_Metallic,_front_left.jpg', '\'21_GMC_Yukon.jpg', '2021_GMC_Yukon_5.3_V8_SLE_from_Iraq_01.jpg', '2021_GMC_Yukon_5.3_V8_SLE_from_Iraq_02.jpg']),
    ]),
    CarModel('gmc', 'Sierra', 'سييرا', [
      Gen('GMT800/GMT880', 1999, 2006, ['1999_GMC_Sierra_2500,_Front_Left,_02-18-2021.jpg', '2000_GMC_Sierra_2500_SLE_Extended_Cab_Wideside_4WD_in_Dark_Toreador_Red_&_Pewter_Two-Tone_Treatment,_front_left,_2024-06-16.jpg', '2003_GMC_Sierra_K1500_Extended_Cab_SLE_Z71_in_Pewter_Metallic,_Front_Right,_01-21-2023.jpg', '2004_GMC_Sierra_1500_SLE_Crew_Cab_in_Silver_Birch_Metallic,_front_left,_09-18-2026.jpg']),
      Gen('GMT902/GMT912', 2007, 2013, ['2009_GMC_Sierra_K1500,_Front_Right,_09-24-2020.jpg', '2012_GMC_Sierra_1500_Crew_Cab_Short_Box_WT_Nevada_Edition_in_Quicksilver_Metallic,_front_left,_2024-03-31.jpg', '2013_GMC_Sierra_1500_Nevada_Edition,_Front_Right,_04-13-2021.jpg', 'Gmc_front.jpg']),
      Gen('GMTK2XX', 2014, 2018, ['2014_GMC_Pick-Up_in_\'13,_front_right.jpg', '2015_GMC_Sierra_1500_SLT_All-Terrain_Double_Cab_Standard_Box_4x4_in_Summit_White,_Front_Right,_2021-04-13.jpg', '2015_GMC_Sierra_K1500_SLT_All_Terrain,_Front_Left,_10-13-2020.jpg', '2018_GMC_Sierra_1500_SLT,_front_5.19.20.jpg', '2018_GMC_Sierra_K1500_SLE_Z71,_Front_Right,_09-17-2020.jpg']),
      Gen('GMTT1XX', 2019, 2026, ['2019_GMC_Sierra_1500_SLE_X31_Off-Road_front_5.31.19.jpg', '2021_GMC_Sierra_1500_AT4,_Front_Left,_03-26-2021_2.jpg', '2021_GMC_Sierra_1500_Crew_Cab_Short_Bed_Elevation_4WD_X31_Off-Road_Package_in_Summit_White,_front_left,_2024-05-27.jpg']),
    ]),
  ]),
  Brand('chevrolet', 'Chevrolet', 'شفروليه', [
    CarModel('chevrolet', 'Tahoe', 'تاهو', [
      Gen('GMT820', 2000, 2006, ['2003_Chevrolet_Tahoe_LS_in_Black,_front_left,_05-09-2026.jpg', '2003_Chevrolet_Tahoe_LT,_front_right,_06-15-2025.jpg', '2004_BARS-294595_front.jpg', '2005_Tahoe_LS_front.jpg', '2005_Tahoe_LS_left.jpg']),
      Gen('GMT921', 2007, 2014, ['2009_Chevrolet_Tahoe_Hybrid_4x4,_front_left,_12-01-2022.jpg', '\'08_Chevrolet_Tahoe_(Montreal).jpg', '07_Chevrolet_Tahoe.jpg', '07-Chevrolet-Tahoe.jpg']),
      Gen('GMTK2UC', 2015, 2020, ['2015_Chevrolet_Tahoe_LT_5.3L_front_02_3.24.19.jpg', '2015_Chevrolet_Tahoe_LT_5.3L_front_3.24.19.jpg', '\'15_Chevrolet_Tahoe_(MIAS_\'14).JPG']),
      Gen('GMTT1UC', 2021, 2026, ['2021_Chevrolet_Tahoe_front_view_(United_States).jpg', '2021_Chevrolet_Tahoe_High_Country,_front_12.24.20.jpg', '2022_Chevrolet_Tahoe_RST,_front_3.7.22.jpg', '2024_Chevrolet_Tahoe_5.3_Z71_V8,_front_right,_06-16-2024.jpg']),
    ]),
    CarModel('chevrolet', 'Suburban', 'سوبربان', [
      Gen('GMT830', 2000, 2006, ['2002_Chevrolet_Suburban_1500_LS_in_Summit_White,_front_left,_09-19-2026.jpg', '\'03-\'06_Chevrolet_Suburban.JPG', '\'06_Chevrolet_Suburban.jpg']),
      Gen('GMT931', 2007, 2014, ['2013_Chevrolet_Suburban_1500_LT_in_Silver_Ice_Metallic,_Front_Left,_12-25-2021.jpg']),
      Gen('GMTK2YC', 2015, 2020, ['2015_Chevrolet_Suburban_1500_LTZ,_front_4.18.19.jpg', '2015_Chevrolet_Suburban_LT_in_black,_front_left_side_view.jpg', 'Chevrolet_Suburban_front_left_view.jpg']),
      Gen('GMTT1YC', 2021, 2026, ['2021_Chevrolet_Suburban_High_Country_Front_View_(United_States).png', '2024_Chevrolet_Suburban_5.3_Z71_V8,_front_left,_06-21-2024.jpg', '2025_Chevrolet_Suburban_LT,_front_5.5.25.jpg', '2025_Chevrolet_Suburban_LT,_front_7.1.25.jpg']),
    ]),
    CarModel('chevrolet', 'Silverado', 'سلفرادو', [
      Gen('GMT800/GMT880', 1999, 2006, ['1999_Chevrolet_Silverado_1500,_Front_Right,_02-18-2021.jpg', '2004_Chevrolet_Silverado_1500,_Front_Right,_04-13-2021.jpg', '2005_Chevrolet_Silverado_2500,_Front_Left,_03-21-2021_(2).jpg']),
      Gen('GMT901/GMT911', 2007, 2013, ['2009_Chevrolet_Silverado_1500,_Front_Left,_05-07-2021.jpg', '2011_Chevrolet_Silverado_1500_LT_Extended_Cab_Standard_Box_4x4_in_Victory_Red,_front_left,_2024-06-17.jpg', '2011_Chevrolet_Silverado_1500_LT,_Front_Right,_05-30-2021.jpg', '2013_Chevrolet_Silverado_1500_LT_in_Summit_White,_front_left,_07-09-2026.jpg']),
      Gen('GMTK2XX', 2014, 2018, ['2015_Chevrolet_Silverado_1500_4-Door_Double_Cab_Standard_Box_WT_4x4_in_Silver_Ice_Metallic,_Front_Left,_06-27-2023.jpg', '2015_Chevrolet_Silverado_1500_LTZ,_front_2.29.20.jpg', '2016_Chevrolet_Silverado_1500_LTZ_Z71_Crew_Cab_in_Black,_front_right.jpg']),
      Gen('GMTT1XX', 2019, 2026, ['2019_Chevrolet_Silverado_1500_Crew_Cab_LT_(front),_10.20.19.jpg', '2020_Chevrolet_Silverado_1500_High_Country,_front_10.25.20.jpg', '2021_Chevrolet_Silverado_1500_LT_4x4_Double_Cab,_front_right,_09-02-2022.jpg', '2022_Chevrolet_Silverado_1500_LT_in_Summit_White,_Front_Left,_06-26-2022.jpg']),
    ]),
    CarModel('chevrolet', 'Camaro', 'كمارو', [
      Gen('الجيل الخامس', 2010, 2015, ['2014_Chevrolet_Camaro_2LS,_front_left,_08-25-2023.jpg', 'Chevrolet_Camaro_V8_(side).jpg', 'Chevrolet_Camaro,_front.jpg', '\'10_Chevrolet_Camaro_(\'10_Les_chauds_vendredis).jpg', '\'10_Chevrolet_Camaro_(Auto_classique_VAQ_Mont_St-Hilaire_\'11).JPG']),
      Gen('الجيل السادس', 2016, 2024, ['2017_Chevrolet_Camaro_LT_Coupe,_front_left,_09-10-2022.jpg', '2019_Chevrolet_Camaro_base,_front_11.9.19.jpg', '2020_Chevrolet_Camaro_LT1_1SS,_front_3.2.20.jpg', 'Chevy_Camaro_Side_View.jpg', '2021-Chevrolet-Camaro-RS-convertible-front.jpg']),
    ]),
    CarModel('chevrolet', 'Corvette', 'كورفيت', [
      Gen('C5', 1997, 2004, ['1999_Chevrolet_Corvette_5.7_V8_Automatic_(C5)_front.jpg', '1999_Chevrolet_Corvette_Hardtop_in_Arctic_White,_Front_Right,_07-26-2023.jpg', '2002_Chevrolet_Corvette_coupe,_front_left,_06-06-2026.jpg', '2003_Chevrolet_Corvette_coupe,_front_left_(2022_Ellwood_City_Fall_Fest_&_Car_Cruise).jpg']),
      Gen('C6', 2005, 2013, ['2005_Chevrolet_Corvette_1SA_in_Millenium_Yellow,_front_left,_07-14-2021.jpg', '2008_Chevrolet_Corvette_in_Black,_Front_Left,_05-22-2022.jpg', '2009_Chevrolet_Corvette_C6_Z06_front.jpg']),
      Gen('C7', 2014, 2019, ['2014_Chevrolet_Corvette_Stingray_Coupe_2LT_in_Arctic_White,_Front_Left,_06-03-2023.jpg', '2014_Chevy_Corvette_Stingray_front_lip_spoiler.jpg', '2016_Chevrolet_Corvette_Stingray_2LT_Z51_coupe,_front_left,_10-29-2023.jpg', '2016_Chevrolet_Corvette_Stingray_coupe,_front_left,_06-06-2026.jpg']),
      Gen('C8', 2020, 2026, ['2020_Chevrolet_Corvette_(C8)_front_view.jpg', '2021_Chevrolet_Corvette_C8_front.jpg', '2021_Chevrolet_Corvette_Stingray,_front_right,_08-30-2026.jpg', '2021_Cunningham_60th_Anniversary_C8_Corvette,_front_left.jpg']),
    ]),
    CarModel('chevrolet', 'Caprice', 'كابريس', [
      Gen('جيل 1977–1990', 1977, 1990, ['1985_Chevrolet_Caprice_Classic_coupe_in_Medium_Gray_Metallic_and_Silver_Metallic_two-tone,_front_right,_05-09-2026.jpg', '1987_Chevrolet_Caprice_Classic_in_Dark_Blue_Metallic,_front_right,_10-10-2026.jpg', '1989_Chevrolet_Caprice_Classic_in_Medium_Grey_Iridescent,_Front_Right,_08-14-2022.jpg', '1989_Chevrolet_Caprice_Classic,_front_left,_5-15-2021.jpg']),
      Gen('جيل 1991–1996', 1991, 1996, ['1992_Chevrolet_Caprice_in_Dark_Maple_Red_Metallic,_front_left,_08-20-2023.jpg', '1995_Chevrolet_Caprice_Classic_sedan,_front_left_side.jpg', '1995-1996_Chevrolet_Caprice_sedan_front.jpg', '1996_Chevrolet_Caprice_Classic_Sedan,_front_left,_09-16-2022.jpg']),
      Gen('جيل 2006–2017', 2006, 2017, ['2011_Chevrolet_Caprice_PPV_--_12-06-2010_front.jpg', '2006-2008_Chevrolet_Caprice_sedan_01.jpg', '2008_Chevrolet_Caprice_LTZ_(Kuwait)_01.jpg', 'Chevrolet_Caprice_LS_Bahrain_(cropped).jpg']),
    ]),
  ]),
  Brand('ford', 'Ford', 'فورد', [
    CarModel('ford', 'Mustang', 'موستنج', [
      Gen('الجيل الرابع', 1994, 2004, ['1994-1998_Ford_Mustang_coupe,_side_view.jpg', '1997_Ford_Mustang_in_Autumn_Orange,_Front_Right,_08-14-2022.jpg', '2001_Ford_Mustang_Coupe_with_Premium_Equipment_Group,_front_left_(2022_Ellwood_City_Fall_Fest_&_Car_Cruise).jpg', '2003_Ford_Mustang_in_Dark_Shadow_Grey_Metallic,_Front_Left,_05-26-2022.jpg', '2003_Ford_Mustang_Premium_Coupe_in_Black,_Front_Left,_11-28-2022.jpg']),
      Gen('الجيل الخامس', 2005, 2014, ['Ford_Mustang_Row_RSides_SCSN_18Jan2014_(14606411813).jpg', 'Green_white_Ford_Mustang_(front).jpg', 'Green_white_Ford_Mustang_(side).jpg']),
      Gen('الجيل السادس', 2015, 2023, ['2018_Ford_Mustang_Ecoboost_Front.jpg', 'Ford_Mustang_Front_View_Hong_Kong.jpg', 'Ford_Mustang_V6_Coupé_(VI)_–_Frontansicht,_2._Oktober_2016,_New_York.jpg']),
      Gen('الجيل السابع', 2024, 2026, ['2023_Denver_Auto_Show_Ford_Mustang_Dark_Horse_front_right_quarter.jpg', '2024_Ford_Mustang_GT_Premium_convertible,_front_left,_09-28-2024.jpg', '2025_Ford_Mustang_GT_Premium_convertible_with_60th_Anniversary_package,_front_left,_06-15-2025.jpg', '2024_Ford_Mustang_2.3_EcoBoost_in_Race_Red,_front_left,_06-26-2024.jpg']),
    ]),
    CarModel('ford', 'F-150', 'إف 150', [
      Gen('جيل 2004', 2004, 2008, ['2005_Ford_F-150_XL,_Front_Left,_12-29-2020.jpg', '2005_Ford_F-150_XLT_in_Medium_Wedgewood_Blue_Metallic,_front_left,_07-04-2026.jpg', '2006_Ford_F-150_XLT_4x4_SuperCab_6.5\'_Box_in_Arizona_Beige_Clearcoat_Metallic,_Front_Left,_2024-03-08.jpg', '2006_Ford_F150,_Front_Left,_10-02-2020.jpg']),
      Gen('جيل 2009', 2009, 2014, ['2011_Ford_F150_SuperCab,_Front_Right,_06-22-2021.jpg', '2012_Ford_F-150_XLT_in_Tuxedo_Black_Metallic,_front_left,_05-20-2026.jpg', '2013_Ford_F-150_King_Ranch_5.0_Front.jpg', '2014_Ford_F-150_FX4_Tremor_in_Ingot_Silver_Metallic,_Front_Left,_01-06-2022.jpg']),
      Gen('جيل 2015', 2015, 2020, ['2015_Ford_F-150_Lariat_SuperCab_4x4_with_Lariat_Chrome_package,_front_right,_06-22-2024.jpg', '2015_Ford_F-150_XL_EcoBoost_in_Oxford_White,_front_left.jpg', '2015_Ford_F-150_XLT_Super_Cab,_Front_Left,_04-13-2021.jpg', '2015_Ford_F150,_Front_Left,_10-16-2020.jpg']),
      Gen('جيل 2021', 2021, 2026, ['2021_Ford_F-150_(fourteenth_generation)_front_view_01.png', '2021_Ford_F-150_SuperCrew,_front_4.28.21.jpg', '2021_Ford_F150_Supercrew,_Front_Right,_03-09-2021.jpg', '2024_Ford_F-150_King_Ranch_front_view.jpg']),
    ]),
    CarModel('ford', 'Expedition', 'إكسبديشن', [
      Gen('الجيل الثالث', 2007, 2017, ['\'15_Ford_Expedition_EL_--_Front.jpg', 'Ford_Expedition_Max_--_Front.jpg', 'Ford_Expedition_Max_Limited_--_Front.jpg']),
      Gen('الجيل الرابع', 2018, 2024, ['2018_Ford_Expedition_XLT,_front_7.17.19.jpg', '2018_Ford_Expedition_XLT,_front_8.25.19.jpg', '2019_Ford_Expedition_XLT,_front_1.21.20.jpg', '2022_Ford_Expedition_Platinum_unmarked_unit,_front_4.14.23.jpg', '2023_Ford_Expedition_front_view.jpg']),
      Gen('الجيل الخامس', 2025, 2026, ['2025_Ford_Expedition_Platinum_MAX,_front_NYIAS_2025.jpg', '2025_Ford_Expedition_au_SIAM_2025.jpg', '25_Ford_Expedition_Platinum.jpg']),
    ]),
    CarModel('ford', 'Explorer', 'إكسبلورر', [
      Gen('الجيل الخامس', 2011, 2019, ['2011_Ford_Explorer_Limited_(front).jpg', '2011–2016_Ford_Explorer_Front.jpg', '2015_Ford_Explorer_XLT_4WD_in_Oxford_White,_front_right.jpg', '2015_Ford_Explorer_XLT_in_Tuxedo_Black_Metallic,_front_right,_05-20-2026.jpg', '2017_Ford_Explorer_Limited_in_Smoked_Quartz_Metallic,_front_right,_07-08-2026.jpg']),
      Gen('الجيل السادس', 2020, 2026, ['2020_Ford_Explorer_XLT_(2),_front_9.7.20.jpg', '2020_Ford_Explorer_XLT_02-15-2020_Front.jpg', '2020_Ford_Explorer_XLT_in_Oxford_White,_front_left.jpg', '2020_Ford_Explorer_XLT,_front_9.7.20.jpg', '2023_Ford_Explorer_Limited_in_Star_White_Metallic_Tri-Coat,_front_left,_2024-06-04.jpg']),
    ]),
    CarModel('ford', 'Crown Victoria', 'كراون فكتوريا', [
      Gen('جيل 1992', 1992, 1997, ['1992_Ford_Crown_Victoria_LX_in_Blue,_Front_Right,_11-25-2022.jpg', '1992_Ford_Crown_Victoria_LX_in_Medium_Regatta_Blue_Metallic,_front_left,_4-3-2021.jpg', '1997_Ford_Crown_Victoria_in_Medium_Wedgewood_Blue_Metallic,_front_left,_07-05-2024.jpg', '1997_Ford_Crown_Victoria_LX,_front_right,_12-08-2022.jpg', '\'92_Ford_Crown_Victoria_Villanova.jpg']),
      Gen('جيل 1998', 1998, 2011, ['1998_Ford_Crown_Victoria_LX_in_Harvest_Gold_Metallic,_front_left,_7-5-2021.jpg', '2000_Ford_Crown_Victoria,_Front_Right,_09-30-2021.jpg', '2001_Ford_Crown_Victoria,_front_left,_09-06-2026.jpg']),
    ]),
  ]),
  Brand('dodge', 'Dodge', 'دودج', [
    CarModel('dodge', 'Charger', 'تشارجر', [
      Gen('LX/LD', 2006, 2023, ['\'06-\'08_Dodge_Charger_--_Front_(Auto_classique_Bellepros_Vaudreuil-Dorion_\'12).JPG', '\'09-\'10_Dodge_Charger_--_Front.jpg', '\'09-\'10_Dodge_Charger_SXT_--_Front.jpg', '2008_Dodge_Charger_SE_in_Inferno_Red_Crystal_Pearl,_Front_Left,_08-17-2023.jpg']),
      Gen('جيل 2024', 2024, 2026, ['2024_Dodge_Charger_Daytona_RT,_front_4.14.25.jpg', '2024_Dodge_Charger_Daytona_Scat_Pack_in_Redeye,_front_left,_2026-08-30.jpg']),
    ]),
    CarModel('dodge', 'Durango', 'دورانجو', [
      Gen('الجيل الثاني', 2004, 2009, ['2005_Dodge_Durango_SLT_in_Patriot_Blue_Pearl,_front_left,_07-17-2026.jpg', '2006_Dodge_Durango_SLT_4WD_in_Bright_Silver_Metallic_Clearcoat,_front_left,_05-20-2022.jpg', '\'04-\'06_Dodge_Durango.JPG', '04-06_Dodge_Durango_.jpg']),
      Gen('الجيل الثالث', 2011, 2026, ['2021_Dodge_Durango_Citadel_(facelift),_front_6.21.22.jpg', '2021_Dodge_Durango_GT_(facelift),_front_6.21.22.jpg', '2021_Dodge_Durango_GT_(facelift),_front_6.8.22.jpg', '2021_Dodge_Durango_SXT_Blacktop_Package_in_Destroyer_Grey,_front_right,_2026-05-24.jpg', '2026_Dodge_Durango_GT_Plus_in_B5_Blue_Pearl,_front_left,_2026-06-14.jpg']),
    ]),
  ]),
  Brand('jeep', 'Jeep', 'جيب', [
    CarModel('jeep', 'Wrangler', 'رانجلر', [
      Gen('TJ', 1997, 2006, ['1997_Jeep_Wrangler_TJ_SE,_Front_Left,_09-20-2020.jpg', '2001_Jeep_Wrangler_Sahara_in_Black,_front_left,_07-04-2026.jpg', '2005_Jeep_Wrangler_Renegade_4.0_Front.jpg', 'Black_Jeep_Wrangler_Sport_Hardtop_(front).jpg']),
      Gen('JK', 2007, 2018, ['2010_Jeep_Wrangler_Sahara_4WD,_front_left,_08-21-2026.jpg', '2011_Jeep_Wrangler_Sport_in_Flame_Red_Clearcoat,_front_left,_07-10-2026.jpg', '2014_Jeep_Wrangler_Sport_in_Black,_Front_Left,_07-13-2023.jpg', '2015_Jeep_Wrangler_X_CRD_Automatic_2.8_Front.jpg', '2017_Jeep_Wrangler_Sahara_in_Granite_Crystal_Metallic,_Front_Right,_07-29-2023.jpg']),
      Gen('JL', 2018, 2026, ['2021_Jeep_Wrangler_Sport_S_4x4_in_Black,_Front_Left,_01-16-2022.jpg', '2025_Jeep_Wrangler_2-Door_Sport_in_Joose,_front_right,_2025-08-24.jpg', '2018_Jeep_Wrangler_Sahara_Unlimited_Multijet_2.1_Front.jpg', '2018_Jeep_Wrangler_Unlimited_Sport_4-door_front_6.10.18.jpg', '2019_Jeep_Wrangler_Unlimited_Sport_in_Black_Clearcoat,_front_left,_07-10-2026.jpg']),
    ]),
    CarModel('jeep', 'Grand Cherokee', 'جراند شيروكي', [
      Gen('WJ', 1999, 2004, ['2003_Jeep_Grand_Cherokee_CRD_LTD_Automatic_2.7_Front.jpg', '2004_Jeep_Grand_Cherokee_(WJ)_Columbia_Edition_(1_of_6,000)_in_Bright_Silver_1of4.jpg', '2004_Jeep_Grand_Cherokee_(WJ)_Columbia_Edition_(1_of_6,000)_in_Bright_Silver_2of4.jpg']),
      Gen('WK', 2005, 2010, ['2005_Jeep_Grand_Cherokee_front.jpg', '2006_Jeep_Grand_Cherokee_CRD_Limited_Automatic_3.0_Front.jpg', '2006_Jeep_Grand_Cherokee_Laredo_in_Black,_front_right,_07-04-2026.jpg', '2007_Jeep_Grand_Cherokee_Laredo_in_Red_Rock_Crystal_Pearlcoat,_front_left,_06-13-2026.jpg']),
      Gen('WK2', 2011, 2021, ['2012_Jeep_Grand_Cherokee_Laredo_X_in_Stone_White_Clearcoat,_front_left,_06-13-2026.jpg', 'Jeep_Grand_Cherokee_3.0_CRD_4X4_Laredo_WK2_Bright_White_(1).jpg', 'Jeep_Grand_Cherokee_3.0_CRD_4X4_Laredo_WK2_Bright_White_(3).jpg']),
      Gen('WL', 2021, 2026, ['2022_Jeep_Grand_Cherokee_Summit_Reserve_4x4_in_Bright_White,_Front_Left,_01-16-2022.jpg', '2023_Jeep_Grand_Cherokee_Limited_in_Dark_Garnet_Red_Pearl,_front_right.jpg', '2025_Jeep_Grand_Cherokee_Laredo_in_Silver_Zynith,_front_left,_2025-08-24.jpg', 'Jeep_GRAND_CHEROLEE_LIMITED_(7BA-WL20)_front.jpg', '2021_Jeep_Grand_Cherokee_L_Laredo,_front_7.2.22.jpg']),
    ]),
  ]),
  Brand('hyundai', 'Hyundai', 'هيونداي', [
    CarModel('hyundai', 'Elantra', 'إلنترا', [
      Gen('HD', 2006, 2010, ['2007_Hyundai_Elantra_GL_in_Regatta_Blue,_Front_Right,_07-31-2022.jpg', 'Hyundai_Elantra_(fourth_generation)_(front),_Serdang.jpg', '\'07_Hyundai_Elantra.jpg', '\'10_Hyundai_Elantra_(MIAS_\'10).jpg', '07_Hyundai_Elantra.jpg']),
      Gen('MD', 2010, 2015, ['11-13_Hyundai_Elantra_03-27-2020_Front.jpg', '2011_Hyundai_Elantra_GLS_in_Radiant_Silver,_front_right,_2024-06-04.jpg', '2011_Hyundai_Elantra,_Front_Left,_07-17-2021.jpg', '2012_Hyundai_Elantra_1.6_GL_in_Ceramic_White,_front_right.jpg', '2012_Hyundai_Elantra_GLS,_Front_Left,_10-13-2020.jpg']),
      Gen('AD', 2015, 2020, ['2017_Hyundai_Elantra_(AD)_front_3.25.18.jpg', '2017_Hyundai_Elantra_Sport_front_9.6.18.jpg', '2017_Hyundai_Elantra_Sport_in_Iron_Grey,_Front_Left,_08-06-2022.jpg', '2017_Hyundai_Elantra_Sport_in_Iron_Grey,_Front_Left.jpg', '2017_Hyundai_Elantra_Sport_in_Platinum_Silver,_Front_Right,_08-19-2023.jpg']),
      Gen('CN7', 2020, 2026, ['2020_Beijing-Hyundai_Elantra_(front).jpg', '2021_Hyundai_Elantra_1.6_Premium_black_front_view_in_Brunei.jpg', '2021_Hyundai_Elantra_1.6AT_High_Spec_red_front_view_in_Brunei.jpg', '2021_Hyundai_Elantra_Essential,_Front_Left,_11-29-2020.jpg']),
    ]),
    CarModel('hyundai', 'Sonata', 'سوناتا', [
      Gen('NF', 2004, 2009, ['2006_Hyundai_Sonata_GL,_Front_Left,_10-27-2021.jpg', '2006_Hyundai_Sonata_in_Black,_front_right.jpg', '2009_Hyundai_Sonata_GL_in_Natural_Khaki,_front_right,_2024-09-29.jpg', '2009_Hyundai_Sonata_GLS_in_Natural_Khaki,_Front_Right,_08-06-2022.jpg', '2009_Hyundai_Sonata_GLS_in_Natural_Khaki,_Front_Right.jpg']),
      Gen('YF', 2009, 2014, ['2011_Hyundai_Sonata_GLS_in_Black_Onyx_Pearl,_front_left,_11-21-2026.jpg', '2012_Hyundai_Sonata_Limited,_front_left,_05-09-2023.jpg', '2012_Hyundai_Sonata_Limited,_front_left,_05-16-2023.jpg', '2013_Hyundai_Sonata_GLS,_Front_Right,_09-14-2020.jpg']),
      Gen('LF', 2014, 2019, ['18_Hyundai_Sonata_(LF)_front.jpg', '2017_hyundai_sonata_front-side_(2).png', '2017_hyundai_sonata_front-side.png']),
      Gen('DN8', 2019, 2026, ['2019_Hyundai_Sonata_(DN8)_front_in_bright_red,_NYIAS_2019.jpg', '2020_Hyundai_Sonata_Limited_1.6T,_front_1.21.20.jpg', '2020_Hyundai_Sonata_Limited,_front_2.26.21.jpg', '2020_Hyundai_Sonata_SE,_front_left,_12-08-2022.jpg', '2020_Hyundai_Sonata_SE,_front_left.jpg']),
    ]),
    CarModel('hyundai', 'Tucson', 'توسان', [
      Gen('LM', 2009, 2015, ['2010_Hyundai_Tucson_GL_in_Diamond_Silver,_Front_Left,_06-12-2023.jpg', '2014_Hyundai_Tucson_GLS_AWD_in_Garnet_Red,_Front_Right,_05-18-2023.jpg', '2014_Hyundai_Tucson_GLS,_Front_Right,_03-16-2021.jpg', 'Hyundai_Tucson_Front.JPG']),
      Gen('TL', 2015, 2020, ['2015_Hyundai_Tucson_SE_NAV_CRDi_2.0_Front.jpg', '2016_Hyundai_Tucson_2.0L_Premium_AWD_in_Caribbean_Blue,_front_left,_2024-08-16.jpg', '2018_Hyundai_Tucson_Elite_front.jpg', '2018_Hyundai_Tucson_Go!_SE_T-GDi_1.6_Front.jpg', '2018_Hyundai_Tucson_Premium_SE_CRDi_2WD_facelift_2.0_Front.jpg']),
      Gen('NX4', 2020, 2026, ['2022_Hyundai_Tucson_Preferred,_Front_Right,_05-24-2021.jpg', '2022_Hyundai_Tucson_SEL,_front_5.2.22.jpg', '2023_Hyundai_Tucson_Signature_(India)_front_view.jpg', '2024_Hyundai_Tucson_Preferred_in_Ultimate_Red,_front_left,_2024-09-30.jpg']),
    ]),
    CarModel('hyundai', 'Santa Fe', 'سنتافي', [
      Gen('CM', 2006, 2012, ['2008_Hyundai_Santa_Fe_SE_in_Silver_Blue,_front_left,_11-21-2026.jpg', '2009_Hyundai_Santa_Fe_2.7L_GL_in_Natural_Khaki,_front_right,_2025-07-06.jpg', '2009_Hyundai_Santa_Fe_GLS,_Front_Left,_04-06-2020.jpg', '2009_Hyundai_Santa_Fe_GLS,_Front_Right,_09-20-2020.jpg', '2011_Hyundai_Santa_Fe_Premium_CRDi_2.2_Front.jpg']),
      Gen('DM', 2012, 2018, ['2014_Hyundai_Santa_Fe_CRDi_(front),_Ciater,_Subang.jpg', '20140326_Santafe_DM_Front_side.png', 'Hyundai_Santa_Fe_(III)_–_Frontansicht,_2._September_2012,_Düsseldorf.jpg', 'Hyundai_Santa_Fe_2.2_CRDi_4WD_Premium_(III)_–_Frontansicht,_15._September_2012,_Düsseldorf.jpg']),
      Gen('TM', 2018, 2023, ['2019_Hyundai_Santa_Fe_front_1.21.19.jpg', '2019_Hyundai_Santa_Fe_front_4.2.18.jpg', '2019_Hyundai_Santa_Fe_HTRAC_Front.jpg', '2020_Hyundai_Santa_Fe_SEL,_front_right.jpg']),
      Gen('MX5', 2023, 2026, ['2024_Hyundai_Santa_Fe_2.5_GLS_2WD_in_Abyss_Black_Pearl,_front_right.jpg', '2024_Hyundai_Santa_Fe_2.5_GLS_AWD_in_Creamy_Pearl_White,_front_left,_05-18-2024.jpg', '2024_Hyundai_Santa_Fe_2.5T_Calligraphy_AWD_in_Creamy_White_Pearl,_front_right.jpg', '2024_Hyundai_Santa_Fe_Calligraphy_AWD_in_Rockwood_Green_Pearl,_front_right.jpg', '2024_Hyundai_Santa_Fe_Hybrid_Preferred_in_White_Cream,_front_left,_2024-06-30.jpg']),
    ]),
    CarModel('hyundai', 'Accent', 'أكسنت', [
      Gen('MC', 2005, 2011, ['2008_Hyundai_Accent_GS_in_Tango_Red,_Front_Left,_06-13-2022.jpg', '2010_Hyundai_Accent_Blue_hatch_--_NHTSA_front.jpg', '2010_Hyundai_Accent_GLS_Sedan_in_Platinum_Silver_Metallic,_Front_Right,_11-01-2022.jpg', '2010_Hyundai_Accent_GS_in_Bright_Red,_Front_Right,_09-15-2022.jpg', '2011_Hyundai_Accent_GLS_sedan_in_Dark_Sapphire_Blue_Pearl,_front_left.jpg']),
      Gen('RB', 2010, 2017, ['2012_Hyundai_Accent_SE_--_01-11-2012_front.jpg', '2014-2017_Hyundai_Solaris_Sedan_(front).jpg', '2016_Hyundai_Accent_SE_5-Door_in_Century_White,_front_left,_2024-11-06.jpg', '2016_Hyundai_Accent_SE_in_Century_White,_Front_Right,_04-24-2022.jpg', '2016_Hyundai_Accent_SE_sedan_in_Ultra_Black_Pearl,_front_left,_05-16-2026.jpg']),
      Gen('HC', 2017, 2022, ['2018_Hyundai_Accent_1.6L_front_02_7.28.18.jpg', '2018_Hyundai_Accent_1.6L_front_7.28.18.jpg', '2018_Hyundai_Accent_front_7.29.18.jpg', '2019_Hyundai_Accent_1.6L,_front_10.8.19.jpg', '2019_Hyundai_Accent_Preferred_in_Urban_Grey,_Front_Left,_05-22-2022.jpg']),
    ]),
  ]),
  Brand('kia', 'Kia', 'كيا', [
    CarModel('kia', 'Sportage', 'سبورتاج', [
      Gen('SL', 2010, 2015, ['2010_KIA_Sportage_First_Edition_-_1998cc_2.0_(163PS)_Petrol_-_Silver_-_05-2024,_Front.jpg', '2013_Kia_Sportage_1_1.6_Front.jpg', '2014_Kia_Sportage_2.0_SL_front.jpg', 'Kia_Sportage_2.0_CRDi_AWD_Platinum_Edition_(III,_Facelift)_–_Frontansicht,_4._Mai_2014,_Düsseldorf.jpg', 'Kia_Sportage_Front.JPG']),
      Gen('QL', 2015, 2021, ['17_kia_sportage_white_side.jpg', '2016_Kia_Sportage_-_Front_1.JPG', '2016_Kia_Sportage_-_Front_2.JPG', '2016_Kia_Sportage_First_Edition_CRDI_Automatic_2.0_Front.jpg']),
      Gen('NQ5', 2021, 2026, ['2022_KIA_Sportage_GT-Line_-_1598cc_1.6_(148PS)_Petrol_-_Orange_Fusion_-_02-2025,_Front.jpg', '2023_Kia_Sportage_(NQ5)_in_White,_front_left.jpg', '2023_Kia_Sportage_LX_in_Gravity_Grey,_Front_Left,_05-22-2022.jpg', '2023_Kia_Sportage_SX-Prestige_in_Wolf_Gray,_front_left.jpg', '2023_Kia_Sportage_X-Line_AWD,_front_right,_12-08-2022.jpg']),
    ]),
    CarModel('kia', 'Sorento', 'سورينتو', [
      Gen('XM', 2009, 2014, ['2012_Kia_Sorento_LX_in_Titanium_Silver,_Front_Right,_08-21-2022.jpg', '2014_Kia_Sorento_2.2_KX-3_4X4_Automatic_Front.jpg', '2014_Kia_Sorento_LX_in_Ebony_Black,_Front_Left,_2023-11-16.jpg', '2015_Kia_Sorento_KX-3_SAT_NAV_CRDi_2.2_Front.jpg', 'Kia_Sorento_2.2_CRDi_AWD_Spirit_(XM)_–_Frontansicht,_15._Juli_2012,_Düsseldorf.jpg']),
      Gen('UM', 2014, 2020, ['2017_Kia_Sorento_EX_Turbo_AWD_in_Sparkling_Silver_Metallic,_Front_Right,_05-22-2022.jpg', '2017_Kia_Sorento_KX-4_4X4_Automatic_2,2_Front.jpg', '2018_Kia_Sorento_KX-2_CRDi_ISG_4X4_2.2_Front.jpg', '2018_Kia_Sorento_KX-2_CRDI_ISG_4X4_2.2_Front.jpg', '2019_Kia_Sorento_KX-2_CRDi_ISG_4X4_2.2_Front.jpg']),
      Gen('MQ4', 2020, 2026, ['2021_Kia_Sorento_AWD_white_front_view_in_Brunei.jpg', '2021_Kia_Sorento_blue_front_view_in_Brunei.jpg', '2021_Kia_Sorento_brown_front_view_in_Brunei.jpg', '2021_Kia_Sorento_grey_front_view_in_Brunei.jpg', '2021_Kia_Sorento_LX_Plus,_Front_Left,_01-17-2021.jpg']),
    ]),
    CarModel('kia', 'Optima', 'أوبتيما', [
      Gen('TF', 2010, 2015, ['2014_Kia_Optima_EX,_Front_Right,_09-14-2020.jpg', 'Kia_Optima_1.7_CRDi_Spirit_–_Frontansicht,_3._März_2012,_Düsseldorf.jpg', '2013_Kia_Optima_Hybrid,_front_left_(Stockholm).jpg', '2014_Kia_Optima_EcoHybrid,_Front_Left,_09-27-2020.jpg', '2014_Kia_Optima_Hybrid_EX_in_Bright_Silver,_Front_Right,_08-22-2023.jpg']),
      Gen('JF', 2015, 2020, ['2015_Kia_Optima_3_ISG_CRDi_1.7_Front.jpg', '2016_Kia_Optima_SI_front.jpg', '2018_Kia_Optima_2_CRDi_ISG_1.6_facelift_Front.jpg', '2018_Kia_Optima_EX_front_5.23.18.jpg', '2018_Kia_Optima_GT_blue_front.jpg']),
    ]),
    CarModel('kia', 'Cerato', 'سيراتو', [
      Gen('TD', 2008, 2013, ['Kia_Cerato_(II)_–_f_02012026.jpg']),
      Gen('YD', 2012, 2018, ['Kia_Cerato_MK_3.5_front_view_in_Brunei.jpg', '2013_Kia_Cerato_(YD_MY13)_Si_sedan_(2015-05-29)_01_(cropped).jpg', '2013_Kia_Cerato_(YD_MY13)_Si_sedan_(2015-05-29)_01.jpg', '2013_Kia_Cerato_1.6_in_Subang_Jaya,_Malaysia_(01).jpg']),
      Gen('BD', 2018, 2024, ['2020_Kia_Cerato_GT_hatch_(Australia)_front_view.jpg', '2020_Kia_Cerato_S_front.jpg', '2021_Kia_Cerato_GT-Line_Limited_Edition_front_left.jpg', '2021_Kia_Cerato_GT-Line_Limited_Edition_front_right.jpg', '2021_Kia_Cerato_sedan_base_silver_front_view_in_Brunei.jpg']),
    ]),
  ]),
  Brand('honda', 'Honda', 'هوندا', [
    CarModel('honda', 'Accord', 'أكورد', [
      Gen('جيل 2007', 2007, 2012, ['Honda_Accord_(2008)_front.JPG', 'Honda_Accord_2.2_i-DTEC_Lifestyle_(VIII,_Facelift)_–_Frontansicht,_11._Februar_2013,_Düsseldorf.jpg', 'Honda_Accord_front_(2008).jpg']),
      Gen('جيل 2013', 2012, 2017, ['2013_Honda_Accord_EX-L,_Front_Left,_08-06-2020.jpg', '2013_Honda_Accord_EX-L,_Front_Left,_09-15-2020.jpg', '2013_Honda_Accord_LX_sedan_in_White_Orchard_Pearl,_front_right,_04-26-2025.jpg', '2015_Honda_Accord_Sport_in_Crystal_Black_Pearl,_front_right,_09-26-2026.jpg']),
      Gen('جيل 2017', 2017, 2022, ['2017_GAC-Honda_Accord_(front).jpg', '2018_Honda_Accord_front_3.29.18.jpg', '2018_Honda_Accord_front_4.1.18.jpg', '2020_Honda_Accord_Touring_in_Platinum_White_Pearl,_Front_Left,_09-03-2022.jpg', '2021_Honda_Accord_Sport_(facelift),_front_11.30.21.jpg']),
      Gen('جيل 2022', 2022, 2026, ['2023_Honda_Accord_EX_in_Canyon_River_Blue_Metallic,_Front_Left,_04-07-2023.jpg', '2023_Honda_Accord_EX_in_Meteoroid_Grey_Metallic,_Front_Left,_03-17-2023.jpg', '2023_Honda_Accord_EX_in_Meteoroid_Grey_Metallic,_Front_Left2,_03-17-2023.jpg', '2023_Honda_Accord_EX_in_Platinum_White_Pearl,_front_right,_04-26-2025.jpg', '2023_Honda_Accord_EX,_front_2.12.23.jpg']),
    ]),
    CarModel('honda', 'Civic', 'سيفيك', [
      Gen('جيل 2005', 2005, 2011, ['Honda_Civic_(VIII)_–_Frontansicht,_13._Juni_2011,_Wuppertal.jpg', 'Honda_Civic_(2009_facelift)_(front).jpg', 'Honda_Civic_(8.Generation)_front.jpg', 'Honda_Civic_1.8_50_Jahre_Edition_(VIII,_Facelift)_–_Frontansicht,_21._Mai_2011,_Mettmann.jpg']),
      Gen('جيل 2011', 2011, 2015, ['Honda_Civic_sedan_front_-_2012_Montevideo_Motor_Show.jpg', '2012_Honda_Civic_1.8_EXi_iVTEC_in_Carnelian_Red,_front_left.jpg', 'Honda_Civic_1.8_(Front)_in_Telanai_Indah_Estate.jpg']),
      Gen('جيل 2015', 2015, 2021, ['2017_Honda_Civic_EX-T_coupe_front_1.21.19.jpg', '2019_Honda_Civic_coupe_(facelift),_front_12.16.19.jpg', 'Honda_Civic_Coupé_USDM_front.jpg', '2017_Honda_Civic_EX_VTEC_1.0_Front.jpg', '2017_Honda_Civic_EX_VTEC_CVT_1.0_Front.jpg']),
      Gen('جيل 2021', 2021, 2026, ['2022_Honda_Civic_Sport_Touring,_Front_Right,_11-07-2021.jpg', 'Honda_CIVIC_EX_(6BA-FL1)_front.jpg', '2022_Honda_Civic_EX,_front_10.29.21.jpg']),
    ]),
  ]),
  Brand('mitsubishi', 'Mitsubishi', 'ميتسوبيشي', [
    CarModel('mitsubishi', 'Pajero', 'باجيرو', [
      Gen('الجيل الثاني', 1991, 1999, ['1991_Mitsubishi_Pajero_2.5TD_Wagon_LWB,_front_left.jpg', '1991_Mitsubishi_Pajero_2.5TD_Wagon_LWB,_front_right_(Bridgehampton).jpg', '1999_Mitsubishi_Pajero_2.8_Field_Master_4x4,_front_right,_06-29-2024.jpg', '2001_Mitsubishi_Pajero_2.8_Field_Master_4x2,_front_left,_06-23-2024.jpg']),
      Gen('الجيل الثالث', 1999, 2006, ['Mitsubishi_Pajero_3.2_DI-D_(V60,_Facelift)_–_Frontansicht,_14._März_2011,_Wülfrath.jpg', 'Mitsubishi_Pajero_3rd_Generation_(2000-2002)_at_Lok_Wah_South_Estate_(Front).jpg', 'Mitsubishi_Pajero_front.jpg', 'Mitsubishi_Pajero_III_front.JPG']),
      Gen('الجيل الرابع', 2006, 2021, ['2007_Mitsubishi_Pajero_3.8_SWB_silver_front.jpg', 'Mitsubishi_Pajero_(V80)_front.jpg', '2007_Mitsubishi_Pajero_(NS)_Exceed_wagon_01.jpg', '2007_Mitsubishi_Pajero_SWB.jpg']),
    ]),
  ]),
  Brand('mercedes', 'Mercedes-Benz', 'مرسيدس', [
    CarModel('mercedes', 'G-Class', 'جي كلاس', [
      Gen('W463', 1990, 2018, ['2005_silver_Mercedes_G-Class_front.JPG', 'Mercedes_W463_front_20070609.jpg', 'Mercedes-Benz_W463_Front_View.jpg', 'Mercedes-Benz_G500_(W463)_front.jpg', 'Mercedes-Benz_G_350_BlueTEC_(W_463,_2._Facelift)_–_Frontansicht,_11._Februar_2013,_Düsseldorf.jpg']),
      Gen('W463 الجديد', 2018, 2024, ['Black_Mercedes-Benz_G_350d_(W463)_front.jpg', 'Mercedes-Benz_G_400_d_(W463)_front.jpg', 'Mercedes-Benz_G_400d_(W463)_front.jpg', 'Mercedes-Benz_G_400d_(W463A)_front.jpg']),
    ]),
    CarModel('mercedes', 'S-Class', 'إس كلاس', [
      Gen('W140', 1991, 1998, ['20250731_Youth_residential_complex_in_Zelenograd_territory_(76379).jpg', 'Mercedes_W140_front_20070609.jpg', 'Mercedes_W140_front_20071109.jpg', 'Mercedes-Benz_S-Klasse_(W_140,_Facelift)_–_Frontansicht,_10._August_2013,_Hilden_(cropped).jpg']),
      Gen('W220', 1998, 2005, ['2000_Mercedes-Benz_S320_-_3199cc_3.2_(224PS)_Petrol_-_Chalcedony_Blue_-_12-2023,_Front.jpg', '26th_Annual_New_London_to_New_Brighton_Antique_Car_Run_(7743714214).jpg', 'Mercedes_W220_front_20071025.jpg', 'Mercedes_S-Klasse_Facelift_front.jpg']),
      Gen('W221', 2005, 2013, ['Mercedes_S_320_CDI_(W221)_front.jpg', 'Mercedes_S_320_CDI_20090808_front.JPG', 'Mercedes_S_420_CDI_front.JPG', 'Mercedes_S_500_20090214_front.jpg', 'Mercedes_S-Klasse_(W221)_20090611_front.JPG']),
      Gen('W222', 2013, 2020, ['2019_Mercedes-Benz_W222_S350d_in_Anthracite_Blue_Metallic,_front_right.jpg', 'Mercedes-Benz_S_350_BlueTEC_AMG_Line_(W_222)_–_Frontansicht,_25._September_2013,_Velbert.jpg', 'Mercedes-Benz_S_500_(W_222)_–_Frontansicht,_6._April_2014,_Neuss.jpg']),
      Gen('W223', 2020, 2026, ['2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Front.jpg', 'W223_Front.jpg', '0_Mercedes-Benz_W223_3.jpg', '00_Mercedes-Benz_W223_s400d.jpg']),
    ]),
    CarModel('mercedes', 'E-Class', 'إي كلاس', [
      Gen('W210', 1995, 2002, ['1997_Mercedes-Benz_E200_Elegance_Automatic_2.0_Front.jpg', '1998_Mercedes-Benz_E430,_Front_Left,_09-15-2020.jpg', 'Mercedes_W210_front_20071025.jpg', 'Mercedes_W210_front_20080320.jpg']),
      Gen('W211', 2002, 2009, ['Mercedes_E-Klasse_(W211)_Avantgarde_20090610_front.JPG', 'Mercedes-Benz_E_500_Elegance_(W_211)_–_Frontansicht,_13._Mai_2011,_Velbert.jpg', '2004_Mercedes-Benz_E320_CDi_Avantgarde_Automatic_3.2_(With_AMG_Aesthetic)_Front.jpg', 'HK_中環_Central_Soho_士丹頓街_Staunton_Street_sidewalk_carpark_store_shops_Dec-2010.jpg']),
      Gen('W212', 2009, 2016, ['2010_Mercedes-Benz_E350_4Matic_in_Palladium_Silver_Metallic,_Front_Right,_05-22-2022.jpg', 'Mercedes_E_200_CDI_BlueEFFICIENCY_Avantgarde_(W212)_front_20100621.jpg', 'Mercedes_E_200_CDI_BlueEFFICIENCY_Avantgarde_(W212)_front-1_20100621.jpg', 'Mercedes_E_200_CDI_BlueEFFICIENCY_Elegance_(W212)_front_20100723.jpg', 'Mercedes_E_200_CGI_BlueEFFICIENCY_Avantgarde_(W212)_front_20100516.jpg']),
      Gen('W213', 2016, 2023, ['2021_Mercedes-Benz_E_200_front.jpg', '2016_Mercedes-Benz_E220d_AMG_Line_Premium+_2.0_Front.jpg', '2018_Mercedes-Benz_E_200_front.jpg', '2019_Mercedes-Benz_E220d_SE_Automatic_2.0_Front.jpg']),
      Gen('W214', 2023, 2026, ['Mercedes-Benz_E_200_AVANTGARDE_(4AA-214050C)_front.jpg', 'Mercedes-Benz_E_200_Edition_Exclusive_(W214)_front.jpg', 'The_frontview_of_Mercedes-Benz_E_200_Edition_Exclusive_(W214).jpg', '2023_Mercedes_E220d_AMG_Line_Premium+_MHEV_Auto.jpg', '2024_Mercedes-Benz_E-Class_E220d_AMG_Line.jpg']),
    ]),
  ]),
  Brand('bmw', 'BMW', 'بي إم دبليو', [
    CarModel('bmw', '3 Series', 'الفئة الثالثة', [
      Gen('E46', 1998, 2006, ['50093_-_temporary_(short_term)_front.jpg', 'BMW_316ti_Compact_M-Sportpaket_(E46)_Facelift_front_20100627.jpg', 'BMW_316ti_Compact_M-Sportpaket_front+side-2004.jpg']),
      Gen('E90', 2005, 2012, ['BMW_3_series_front.JPG', 'BMW_3er_(E90)_Facelift_20090720_front.JPG', 'BMW_3er_(E90,_Facelift)_–_Frontansicht,_26._Juni_2011,_Düsseldorf.jpg', 'BMW_3er_V_Facelift_front_20100329.jpg', 'Bmw_e90_facelift_front.jpg']),
      Gen('F30', 2012, 2019, ['White_BMW_car_seen_from_front.jpg', '2016_BMW_3_Series_sedan_in_Mineral_Grey_Metallic,_front_view_parked_on_residential_street.jpg', '2013_BMW_318d_SE_-_1995cc_2.0_(143PS)_Diesel_-_Alpine_White_-_06-2024,_Front.jpg']),
      Gen('G20', 2019, 2026, ['2019_BMW_318d_SE_Automatic_2.0_Front.jpg', '2019_BMW_320d_xDrive_M_Sport_2.0_Front.jpg', '2019_BMW_330i_M_Sport_2.0_Front.jpg', '2019_Brilliance-BMW_325i_(front).jpg', '2020_BMW_330i_xDrive_in_Mineral_White,_Front_Right,_07-19-2022.jpg']),
    ]),
    CarModel('bmw', '5 Series', 'الفئة الخامسة', [
      Gen('E39', 1995, 2004, ['2000_BMW_528i_Sedan_in_Jet_Black,_Front_Left,_07-12-2023.jpg', 'BMW_E39_523i_Front.jpg', 'BMW_E39_523i_MY1999_front.jpg']),
      Gen('E60', 2003, 2010, ['2003_BMW_520i_SE_2.2_Front.jpg', '2004_BMW_520i_E60,_front_left,_06-16-2024.jpg', '2005_BMW_525d_M_Sport_2.5_Front.jpg', '2007_BMW_520d_E60,_front_right,_06-30-2024.jpg', 'BMW_520d_(E60)_Facelift_front_20100723.jpg']),
      Gen('F10', 2010, 2017, ['2014_BMW_520i_F10_Front.jpg', 'BMW_5_Series_saloon_(F10)_silver,_front_view_(8578443188).jpg', 'BMW_520d_(F10)_–_Frontansicht,_12._Juni_2011,_Düsseldorf.jpg', 'BMW_520d_M-Sportpaket_(F10)_–_Frontansicht_(1),_2._Juli_2011,_Düsseldorf.jpg']),
      Gen('G30', 2017, 2023, ['2018_BMW_520d_xDrive_M_Sport_Automatic_2.0_Front.jpg', '2018_BMW_540i_in_white,_front_right.jpg', '2018_BMW_540i_xDrive_with_M_Sport_package_in_Alpine_White,_front_left,_2025-10-06.jpg', 'BMW_523d_xDrive_M_Sport_(3DA-JF20)_front.jpg', 'BMW_523i_Luxury_(G30)_front.jpg']),
    ]),
    CarModel('bmw', 'X5', 'إكس 5', [
      Gen('E53', 1999, 2006, ['2002_BMW_X5_Sport_Automatic_4.4_Front.jpg', 'BMW_E53_front_20071104.jpg', 'BMW_E53_front_20080524.jpg', 'BMW_E53_front_20090104.jpg', 'BMW_X5_(E53,_Facelift)_–_Frontansicht,_12._Juni_2011,_Düsseldorf.jpg']),
      Gen('E70', 2006, 2013, ['2007_BMW_X5_SE_7S_Automatic_3.0_Front.jpg', 'BMW_X5_(E70)_front.jpg', 'BMW_X5_(E70,_Facelift)_–_Frontansicht,_1._Mai_2012,_Wülfrath.jpg']),
      Gen('F15', 2013, 2018, ['2016_BMW_X5_xDrive35i_(US)_front_3.9.18.jpg', '2016_BMW_X5_xDrive40d_M_Sport_Automatic_3.0_Front.jpg', '2018_BMW_X5_XDrive40E_Performance_in_Imperial_Blue_Metallic,_front_left,_07-02-2026.jpg', 'BMW_X5_xDrive40d_Front_view_Port_of_Tallinn_25_April_2014.JPG']),
      Gen('G05', 2018, 2026, ['2019_BMW_X5_xDrive30d_M_Sport_Automatic_3.0_Front.jpg', '2020_BMW_X5_G05_xDrive30d_M_Sport,_front_right,_06-30-2024.jpg', '2020_BMW_X5_xDrive_40i,_front_left.jpg', '0_BMW_X5_4.jpg', '20_BMW_X5_sDrive40i.jpg']),
    ]),
  ]),
  Brand('landrover', 'Land Rover', 'لاند روفر', [
    CarModel('landrover', 'Range Rover', 'رنج روفر', [
      Gen('الجيل الثالث', 2002, 2012, ['2002_Land_Rover_Range_Rover_Vogue_V8_Automatic_4.4_Front.jpg', '2009_black_Range_Rover_HSE_front.JPG', '2009_silver_Range_Rover_Supercharged_front.JPG', '2009_silver_Range_Rover_Supercharged_side_2.JPG', '2012_Range_Rover_HSE_in_Santorini_Black,_front_right,_07-04-2026.jpg']),
      Gen('الجيل الرابع', 2012, 2022, ['Land_Rover_RANGE_ROVER_VOGUE_(ABA-LG3SB)_front.jpg', 'Range_Rover_IV_(front_quarter_left).JPG', 'Range_Rover_IV_(front_quarter).JPG', 'Range_Rover_IV_(front).JPG']),
      Gen('الجيل الخامس', 2022, 2026, ['2022_Land_Rover_Range_Rover_front.png', '2022_Land_Rover_Range_Rover_SE_P440e_AWD_Automatic_3.0_Front.jpg', '2022_Land_Rover_Range_Rover_SE_P440e_AWD_Automatic_3.0_Side.jpg', '2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Front.jpg', '2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Side.jpg']),
    ]),
    CarModel('landrover', 'Defender', 'ديفندر', [
      Gen('الكلاسيكي', 1983, 2016, ['1997_Land_Rover_Defender_bio-diesel,_right_side.jpg', 'Land_Rover_Defender_110_CrewCab_1316_Bier_60_Jahre_NRW-Fest_Duesseldorf_frontright_2006-08-26_U.jpg', 'Land_Rover_Defender_110_CrewCab_1316_Bier_60_Jahre_NRW-Fest_Duesseldorf_sideright_2006-08-26_U.jpg', 'Land_Rover_Defender_110_front_q.jpg']),
      Gen('L663', 2020, 2026, ['Land_Rover_DEFENDER_110_V8_(L663)_front.jpg', '2020_Land_Rover_Defender_110_X_being_tested,_front_left.jpg', '2020_Land_Rover_Defender_D240_SE_Automatic_2.0_Front.jpg', '2020_Land_Rover_Defender_Diesel_Automatic_2.0_Front.jpg', '2020_Land_Rover_Defender_P400SE_AWD_front.jpg']),
    ]),
  ]),
  Brand('mazda', 'Mazda', 'مازدا', [
    CarModel('mazda', 'MX-5', 'إم إكس 5', [
      Gen('NA', 1989, 1997, ['1990_Mazda_MX-5_Miata_in_Mariner_Blue,_front_left,_2025-09-07.jpg', '1990_Mazda_MX-5_Miata,_front_left,_06-08-2024.jpg', '1990_Mazda_MX-5_Miata,_Front_Left,_10-09-2021.jpg']),
      Gen('NB', 1998, 2005, ['1999_Mazda_MX-5_Miata_front_4.28.18.jpg', '2000_Mazda_Miata_Special_Edition,_front_left,_11-16-2024.jpg', '2001_Mazda_MX-5_Miata_Special_Edition,_front_left_(Cruisin\'_the_River_Lowellville_Car_Show,_July_10th,_2023).jpg', '2001_Mazda_MX-5_Miata,_front_left,_05-24-2026.jpg', '2001_Mazda_MX-5_Miata,_front_left,_07-09-2023.jpg']),
      Gen('NC', 2005, 2015, ['2006_Mazda_MX-5_Miata_Grand_Touring_in_Marble_White,_Front_Right,_06-08-2023.jpg', 'Mazda_MX-5_III_front.JPG', 'Mazda_MX-5_III_Niseko_front_20100501.jpg', 'Mazda_MX-5_III._front.JPG', 'Mazda_MX-5_Roadster_(III,_Facelift)_–_Frontansicht,_1._Mai_2012,_Düsseldorf.jpg']),
      Gen('ND', 2015, 2026, ['2015_Mazda_MX-5_ND_2.0_SKYACTIV-G_160_i-ELOOP_Rubinrot-Metallic_Vorderansicht.jpg', '2016_Mazda_MX-5_Miata_Grand_Touring,_front_left,_06-13-2026.jpg', '2016_Mazda_MX-5_Sport_NAV_1.5_Front.jpg', '2023_Mazda_MX-5_2.0_Soft_Top_in_Deep_Crystal_Blue,_front_right.jpg']),
    ]),
    CarModel('mazda', 'RX-7', 'آر إكس 7', [
      Gen('FB/SA', 1978, 1985, ['1979_Mazda_RX-7_front_4.28.18.jpg', '1983_Mazda_RX-7_GSL,_front_left.jpg', '1984_Mazda_RX-7_GSL_in_Sunrise_Red,_Front_Right,_06-18-2022.jpg', '1984_Mazda_RX-7_GSL-SE_in_Tender_Blue,_Front_Right,_06-25-2022.jpg', '1985_Mazda_RX-7_GSL-SE_in_Dover_White,_front_left.jpg']),
      Gen('FC', 1985, 1992, ['1988_Mazda_RX-7_GXL_in_Claret_Mica,_Front_Left,_09-10-2023.jpg', '1988_Mazda_RX-7_GXL_in_Claret_Mica,_Front_Right,_07-25-2023.jpg', '1989_Mazda_RX-7_GTU_in_Noble_White,_front_right.jpg', '1989_Mazda_RX-7_GTU_in_Noble_White,_front_right2.jpg']),
      Gen('FD', 1992, 2002, ['1994_Mazda_RX-7_R2_in_Vintage_Red,_front_left_(Lime_Rock).jpg', 'Mazda_RX-7_FD3S,_front_right,_05-05-2024.jpg', '\'93-\'95_Mazda_RX-7_(Orange_Julep).JPG']),
    ]),
  ]),
];

const List<CarPart> parts = [
  CarPart('شمعة الاحتراق (البوجي)', 'تولّد شرارة تشعل الوقود', ['67d2scd.jpg', 'Bougie.jpg', 'Bougie2.jpg', 'Bujía_Bosch_Yttrium_Super_Plus.JPG']),
  CarPart('قرص الفرامل (الهوب)', 'قرص يدور مع العجلة وتضغط عليه الفرامل', ['Bremsscheibe_PKW_innenbelüftet,_defekt_wegen_Rissen_(Teelicht_zum_Größenvergleich).jpg', 'CAD_model_of_Drilled_and_Slotted_Brake_Rotor.jpg', 'Discos_de_freno_de_Renault_Clio_-_(2).jpg', 'Discos_de_freno_de_Renault_Clio_-_(3).jpg']),
  CarPart('كليبر الفرامل', 'يمسك قرص الفرامل', ['Alcon,_Professional_MotorSport_World_Expo_2024,_Cologne_(P1031147).jpg', 'Automobile_DSC_0112_(5459975181).jpg', 'Bugatti_Chiron,_IAA_2017,_Frankfurt_(1Y7A2871).jpg', 'Discos_de_freno_de_Renault_Clio_-_(4).jpg']),
  CarPart('المساعد (الصدمات)', 'يمتص المطبات', ['Amort.png']),
  CarPart('فلتر الزيت', 'ينظف زيت المحرك', ['3318853_CUMMINS_TJG115561_FORD_OIL.jpg', 'BEST_FIX,_Oil_Filter,.jpg', 'Filtro_olio_avvitabile.JPG', 'Framoilfilterassortment.JPG']),
  CarPart('البطارية', 'تمد السيارة بالكهرباء وهي متوقفة', ['Akumulilo_01.jpg', 'Akumulilo_02.jpg', 'Akumulilo_03.jpg']),
  CarPart('الكربريتر', 'يخلط الوقود والهواء في السيارات القديمة', ['Aircraft_carburetor_PD_2013_2.jpg', 'Aircraft_carburetor_PD_2013_3.jpg', 'Ausseinandergenommene_Suzuki2.JPG']),
  CarPart('عمود الكرنك', 'يحوّل حركة البساتم إلى دوران', ['2001_Mazda_6_Next_Gen_-_Prototype_-_First_drive_(5443439387).jpg', '80erwelle.jpg']),
  CarPart('بخاخ الوقود', 'يرش الوقود داخل المحرك', ['06A906036F_Noozle_of_Fuel_Injector.jpg']),
  CarPart('الجنط', 'يُركَّب عليه الإطار', ['BMW_mule,_Berlin_(P1032429).jpg', 'Ferrari_599_HY_KERS_wheel.jpg', 'Lug-nuts.jpg', 'Mini_Wheels_Close_Up_(2337994172).jpg']),
  CarPart('الشمعة الأمامية (الليت)', 'تنير الطريق ليلًا', ['"_12_-_ITALY_-_FIAT_Freemont_headlamps.jpg', '"_12_-_ITALY_-_LANCIA_DELTA_headlamps.jpg', '"_15_-_ITALY_-_Alfa_Romeo_Giulia_QV_(pre_series)_at_Museo_Alfa_Romeo_Arese_world_premiere_03.jpg']),
  CarPart('الدركسون (المقود)', 'تُوجَّه به السيارة', ['2006_07_15_Wörth_0080_(8585781394)_(2).jpg', '2020_Toyota_Land_Cruiser_V8_Speedometer.jpg', 'Automovilismo_Velocidad_(9956859686).jpg']),
  CarPart('عصا القير', 'تُبدَّل بها السرعات', ['1993_Jeep_Grand_Cherokee_Laredo_-_Blackberry_with_Crimson_interior_14.jpg', 'BPSWA_Leyland_Panther_PSUR1A-1R_(Howard_Porter)_1BPS988-Gear_Lever.jpg']),
  CarPart('العدّاد (الطبلون)', 'يعرض السرعة والدورات', ['"_14_-_ITALY_-_500_Abarth_TFT_-_Speedometers_dashboards_driving_stand_cockpits_Automobile_gauges.JPG', '123,456_kilometres!_(7948500820).jpg', '123456_km_on_Bonner_Ave,_Winnipeg_(504809)_(24164746880).jpg', '1924_De_Dion-Bouton_Speedometer_-_Velocímetro_(4406946521).jpg']),
  CarPart('الشبك الأمامي', 'في واجهة السيارة أمام الرديتر', ['"_11_extotic_white_italian_super_car_-_Ferrari_California.jpg', '"_12_-_ITALY_-_Ferrari_FF_a_Bologna_04.jpg', '14-09-02-oslo-RalfR-164.jpg', '166celebration1.JPG']),
  CarPart('الدفرنس', 'يجعل العجلات تدور بسرعات مختلفة', ['20-TallyTakeupDrive.JPG', '10.5_Sterling.JPG']),
  CarPart('رأس المحرك (السلندر)', 'أعلى المحرك وفيه الصمامات', ['1918_Buick_Jug_Head.jpg', '7mge_head.jpg', '7MGE_head.jpg', 'BMW_M30_B30_pl.JPG']),
  CarPart('سير التايمن', 'ينظّم فتح الصمامات', ['02010_Belt_drives_market_in_Poland_Gates.JPG', 'Cinghia_distribuzione.JPG', 'Timing_belt.jpg']),
  CarPart('الكفر (الإطار)', 'المطاط الذي يلامس الأرض', ['"_13_-_ITALIAN_automotive_engineering_-_Alfa_Romeo_4C_chassis_-_monocoque_carbon_fiber_-_aluminum_platform_(architecture)_DxO_08.jpg', '(1_in_a_multiple_picture_set)_(7309983344).jpg']),
];

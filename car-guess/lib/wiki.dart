import 'dart:convert';
import 'dart:math';

import 'package:http/http.dart' as http;

import 'data.dart';

/// صور مجانية من ويكيميديا كومنز (بدون مفاتيح API).
const userAgent = 'CarGuessGame/1.0 (https://github.com/mxteb/my-apps; Android app)';
const imageHeaders = {'User-Agent': userAgent};

class WikiImage {
  final String title;
  final String url;
  final int? year;
  const WikiImage(this.title, this.url, this.year);
}

final _yearRe = RegExp(r'(?<!\d)(19[3-9]\d|20[0-3]\d)(?!\d)');

// صور لا تصلح لتخمين اسم السيارة (شعارات، داخلية، مجسمات...)
final _badCar = RegExp(
  r'badge|emblem|logo|nameplate|lettering|interior|innenraum|cockpit|dashboard|engine|motor|'
  r'seat|trunk|boot|wheel|rim|key|toy|model car|scale|diecast|lego|hot wheels|matchbox|'
  r'brochure|advert|poster|stamp|crash|wreck|accident|burn|\.svg|\.gif|\.tif|drawing|sketch|'
  r'patent|map|plan|diagram|chart|tail ?light|head ?light|detail|close-?up',
  caseSensitive: false,
);

final _badPart = RegExp(
  r'\.svg|\.gif|\.tif|diagram|drawing|patent|logo|map|chart|animation|schema|scheme',
  caseSensitive: false,
);

class Wiki {
  static final _rng = Random();
  static final Map<String, List<WikiImage>> _cache = {};

  static Future<List<WikiImage>> _search(String search, {RegExp? exclude, int limit = 50, int offset = 0}) async {
    final key = '$search|$offset';
    final cached = _cache[key];
    if (cached != null) return cached;
    final uri = Uri.https('commons.wikimedia.org', '/w/api.php', {
      'action': 'query',
      'format': 'json',
      'formatversion': '2',
      'generator': 'search',
      'gsrsearch': search,
      'gsrnamespace': '6',
      'gsrlimit': '$limit',
      'gsroffset': '$offset',
      'prop': 'imageinfo',
      'iiprop': 'url|mime|size',
      'iiurlwidth': '960',
    });
    final res = await http.get(uri, headers: imageHeaders).timeout(const Duration(seconds: 15));
    if (res.statusCode != 200) {
      throw Exception('HTTP ${res.statusCode}');
    }
    final data = jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    final pages = (data['query']?['pages'] as List?) ?? const [];
    final out = <WikiImage>[];
    for (final p in pages) {
      final title = (p['title'] ?? '') as String;
      final info = (p['imageinfo'] as List?)?.cast<Map<String, dynamic>>();
      if (info == null || info.isEmpty) continue;
      final mime = (info.first['mime'] ?? '') as String;
      if (mime != 'image/jpeg' && mime != 'image/png' && mime != 'image/webp') continue;
      final w = (info.first['width'] ?? 0) as int;
      final h = (info.first['height'] ?? 0) as int;
      if (w < 500 || h < 300) continue;
      if (exclude != null && exclude.hasMatch(title)) continue;
      final url = (info.first['thumburl'] ?? info.first['url']) as String?;
      if (url == null) continue;
      final m = _yearRe.firstMatch(title.replaceFirst('File:', ''));
      out.add(WikiImage(title, url, m == null ? null : int.parse(m.group(1)!)));
    }
    _cache[key] = out;
    return out;
  }

  /// صور سيارة معيّنة. needYear = يجب أن يكون في اسم الملف سنة ضمن عمر الموديل.
  static Future<List<WikiImage>> carImages(CarModel m, {bool needYear = false}) async {
    final brand = brandOf(m);
    final name = m.query ?? '${brand.en} ${m.en}';
    final offset = _rng.nextBool() ? 0 : 50;
    var list = await _search('intitle:"$name" filetype:bitmap', exclude: _badCar, offset: offset);
    if (list.length < 4 && offset != 0) {
      list = await _search('intitle:"$name" filetype:bitmap', exclude: _badCar);
    }
    if (list.length < 4) {
      list = [...list, ...await _search('"$name" filetype:bitmap', exclude: _badCar)];
    }
    // نتأكد أن الاسم الأساسي للموديل موجود في عنوان الملف لتقليل الأخطاء
    final token = m.en.toLowerCase().split(' ').first;
    var good = list.where((i) => i.title.toLowerCase().contains(token)).toList();
    if (good.isEmpty) good = list;
    if (needYear) {
      good = good.where((i) => i.year != null && i.year! >= m.from && i.year! <= m.lastYear).toList();
    }
    return good;
  }

  static Future<List<WikiImage>> partImages(CarPart p) async {
    final list = await _search('intitle:"${p.query.split(' ').first}" ${p.query} filetype:bitmap', exclude: _badPart);
    if (list.length >= 3) return list;
    return [...list, ...await _search('${p.query} filetype:bitmap', exclude: _badPart)];
  }
}

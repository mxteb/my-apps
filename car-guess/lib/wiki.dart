import 'data.dart';

/// الصور مختارة يدويًا من ويكيميديا كومنز ومراجَعة، وتُحمَّل من النت أثناء اللعب.
const userAgent = 'CarGuessGame/2.0 (https://github.com/mxteb/my-apps; Android app)';
const imageHeaders = {'User-Agent': userAgent};

String commonsUrl(String file, {int width = 960}) =>
    'https://commons.wikimedia.org/wiki/Special:FilePath/${Uri.encodeComponent(file.replaceAll(' ', '_'))}?width=$width';

class WikiImage {
  final String file;
  final Gen? gen;
  const WikiImage(this.file, [this.gen]);
  String get url => commonsUrl(file);
  String get title => file;
}

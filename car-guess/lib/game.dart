import 'dart:async';
import 'dart:math';
import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'data.dart';
import 'theme.dart';
import 'wiki.dart';

const totalRounds = 10;
const startLives = 3;
const startHints = 3;

enum Stage { name, year, part }

class RoundData {
  final CarModel car;
  final WikiImage carImg;
  final CarPart? part;
  final WikiImage? partImg;
  final Alignment focus; // جزء الصورة المكبَّر في مرحلة الاسم
  RoundData(this.car, this.carImg, this.part, this.partImg, this.focus);
}

class GameScreen extends StatefulWidget {
  final List<Brand> brands;
  const GameScreen({super.key, required this.brands});
  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  final rng = Random();
  final Set<String> usedModels = {};
  final Set<String> usedParts = {};
  final Set<String> usedImages = {};

  int round = 1;
  Stage stage = Stage.name;
  int score = 0, lives = startLives, hints = startHints, streak = 0, bestStreak = 0;
  int okName = 0, okYear = 0, okPart = 0;

  RoundData? data;
  Future<RoundData>? nextRound;
  bool loading = true;
  String? error;

  // السؤال الحالي
  List<String> options = [];
  final Set<int> removed = {};
  bool answered = false;
  int? chosen;
  bool correct = false;
  int gained = 0;
  String? note;
  bool hintUsed = false;
  Timer? ticker;
  double timeLeft = 0, totalTime = 1;
  int yearValue = 2000, yearMin = 1990, yearMax = 2026;

  int get level => min(4, 1 + (round - 1) ~/ 3);
  double get baseBlur => const [7.0, 10.0, 13.0, 16.0][level - 1];
  double get startScale => const [1.3, 1.5, 1.7, 1.9][level - 1];
  double get questionTime => const [25.0, 22.0, 18.0, 15.0][level - 1];
  int get optionCount => level <= 2 ? 4 : 6;

  List<CarModel> get pool => [for (final b in widget.brands) ...b.models];

  @override
  void initState() {
    super.initState();
    _beginRound();
  }

  @override
  void dispose() {
    ticker?.cancel();
    super.dispose();
  }

  // ---------- تحميل الصور ----------

  Future<bool> _warm(String url) {
    final c = Completer<bool>();
    final stream = NetworkImage(url, headers: imageHeaders).resolve(ImageConfiguration.empty);
    late ImageStreamListener l;
    l = ImageStreamListener(
      (_, _) {
        if (!c.isCompleted) c.complete(true);
        stream.removeListener(l);
      },
      onError: (_, _) {
        if (!c.isCompleted) c.complete(false);
        stream.removeListener(l);
      },
    );
    stream.addListener(l);
    return c.future.timeout(const Duration(seconds: 25), onTimeout: () => false);
  }

  T _pick<T>(List<T> l) => l[rng.nextInt(l.length)];

  Future<RoundData> _loadRound() async {
    Object? lastError;
    for (var attempt = 0; attempt < 8; attempt++) {
      var candidates = pool.where((m) => !usedModels.contains(m.id)).toList();
      if (candidates.isEmpty) {
        usedModels.clear();
        candidates = pool;
      }
      final car = _pick(candidates);
      usedModels.add(car.id);
      List<WikiImage> imgs;
      try {
        imgs = (await Wiki.carImages(car)).where((i) => !usedImages.contains(i.url)).toList();
      } catch (e) {
        lastError = e;
        continue;
      }
      if (imgs.isEmpty) continue;
      final withYear = imgs.where((i) => i.year != null && i.year! >= car.from && i.year! <= car.lastYear).toList();
      if (withYear.isEmpty && attempt < 5) continue;
      final list = withYear.isNotEmpty ? withYear : imgs;
      list.shuffle(rng);
      WikiImage? img;
      for (final candidate in list.take(3)) {
        if (await _warm(candidate.url)) {
          img = candidate;
          break;
        }
      }
      if (img == null) continue;
      usedImages.add(img.url);

      CarPart? part;
      WikiImage? partImg;
      for (var p = 0; p < 4 && partImg == null; p++) {
        var partPool = parts.where((x) => !usedParts.contains(x.ar)).toList();
        if (partPool.isEmpty) {
          usedParts.clear();
          partPool = [...parts];
        }
        final cand = _pick(partPool);
        usedParts.add(cand.ar);
        try {
          final pimgs = (await Wiki.partImages(cand)).where((i) => !usedImages.contains(i.url)).take(15).toList();
          if (pimgs.isEmpty) continue;
          final pi = _pick(pimgs);
          if (await _warm(pi.url)) {
            part = cand;
            partImg = pi;
            usedImages.add(pi.url);
          }
        } catch (_) {}
      }
      final focus = Alignment(rng.nextDouble() * 1.4 - 0.7, rng.nextDouble() * 1.0 - 0.5);
      return RoundData(car, img, part, partImg, focus);
    }
    throw lastError ?? Exception('no images');
  }

  Future<void> _beginRound() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final d = await (nextRound ?? _loadRound());
      nextRound = null;
      if (!mounted) return;
      data = d;
      loading = false;
      _startStage(Stage.name);
      // نجهّز الجولة التالية في الخلفية
      if (round < totalRounds) {
        nextRound = _loadRound();
        nextRound!.catchError((_) => d); // نتجاهل الخطأ هنا ونعيد المحاولة لاحقًا
      }
    } catch (e) {
      nextRound = null;
      if (!mounted) return;
      setState(() {
        loading = false;
        error = 'تعذّر تحميل الصور. تأكد من اتصالك بالإنترنت ثم أعد المحاولة.';
      });
    }
  }

  // ---------- الأسئلة ----------

  void _startStage(Stage s) {
    final d = data!;
    ticker?.cancel();
    setState(() {
      stage = s;
      answered = false;
      chosen = null;
      correct = false;
      gained = 0;
      note = null;
      hintUsed = false;
      removed.clear();
      totalTime = questionTime;
      timeLeft = totalTime;
      if (s == Stage.name) {
        final others = pool.where((m) => m.id != d.car.id).toList()..shuffle(rng);
        if (others.length < optionCount - 1) {
          final extra = [
            for (final b in brands) ...b.models,
          ].where((m) => m.id != d.car.id && !others.contains(m)).toList()..shuffle(rng);
          others.addAll(extra);
        }
        options = [d.car.id, ...others.take(optionCount - 1).map((m) => m.id)]..shuffle(rng);
      } else if (s == Stage.part) {
        final others = parts.where((p) => p.ar != d.part!.ar).toList()..shuffle(rng);
        options = [d.part!.ar, ...others.take(optionCount - 1).map((p) => p.ar)]..shuffle(rng);
      } else {
        yearMin = d.car.from;
        yearMax = d.car.lastYear;
        yearValue = ((yearMin + yearMax) / 2).round();
      }
    });
    ticker = Timer.periodic(const Duration(milliseconds: 100), (_) {
      if (!mounted || answered) return;
      setState(() => timeLeft = max(0, timeLeft - 0.1));
      if (timeLeft <= 0) _finish(false, 0, timeout: true);
    });
  }

  CarModel _model(String id) => [for (final b in brands) ...b.models].firstWhere((m) => m.id == id);

  void _finish(bool ok, int pts, {bool timeout = false, String? extraNote}) {
    ticker?.cancel();
    setState(() {
      answered = true;
      correct = ok;
      if (ok) {
        streak++;
        bestStreak = max(bestStreak, streak);
        if (streak >= 3) pts += 10 * (streak - 2);
      } else {
        streak = 0;
        if (pts == 0) lives--;
      }
      gained = pts;
      score += pts;
      note = timeout ? 'انتهى الوقت!' : extraNote;
    });
  }

  void _answerOption(int i) {
    if (answered || removed.contains(i)) return;
    chosen = i;
    final d = data!;
    final ok = stage == Stage.name ? options[i] == d.car.id : options[i] == d.part!.ar;
    final bonus = (timeLeft * 4).round();
    if (ok) {
      if (stage == Stage.name) okName++;
      if (stage == Stage.part) okPart++;
    }
    _finish(ok, ok ? (stage == Stage.name ? 100 : 80) + bonus : 0);
  }

  void _answerYear() {
    if (answered) return;
    final real = data!.carImg.year!;
    final diff = (yearValue - real).abs();
    final pts = switch (diff) {
      0 => 150,
      1 => 100,
      2 => 70,
      3 => 45,
      4 || 5 => 20,
      _ => 0,
    };
    if (diff <= 2) okYear++;
    final n = diff == 0
        ? 'إصابة دقيقة!'
        : pts > 0
        ? 'قريب، الفرق $diff ${diff <= 10 && diff > 2 ? 'سنوات' : 'سنة'}.'
        : 'بعيد، الفرق $diff سنة.';
    _finish(diff <= 2, pts, extraNote: n);
  }

  void _useHint() {
    if (hints <= 0 || answered || hintUsed) return;
    final d = data!;
    setState(() {
      hints--;
      hintUsed = true;
      if (stage == Stage.year) {
        final real = d.carImg.year!;
        final lo = max(d.car.from, real - rng.nextInt(5));
        yearMin = lo;
        yearMax = min(d.car.lastYear, lo + 7);
        if (yearMax - yearMin < 3) yearMin = max(d.car.from, yearMax - 7);
        yearValue = yearValue.clamp(yearMin, yearMax);
      } else {
        final correctLabel = stage == Stage.name ? d.car.id : d.part!.ar;
        final wrong = [
          for (var i = 0; i < options.length; i++)
            if (options[i] != correctLabel) i,
        ]..shuffle(rng);
        removed.addAll(wrong.take(options.length ~/ 2));
      }
    });
  }

  Future<void> _next() async {
    final d = data!;
    if (lives <= 0) return _end();
    if (stage == Stage.name && d.carImg.year != null) return _startStage(Stage.year);
    if ((stage == Stage.name || stage == Stage.year) && d.partImg != null) return _startStage(Stage.part);
    if (round >= totalRounds) return _end();
    round++;
    await _beginRound();
  }

  // لا نعاقب اللاعب على صورة لم تُعرض
  Future<void> _skipBrokenImage() async {
    ticker?.cancel();
    if (round >= totalRounds) return _end();
    round++;
    await _beginRound();
  }

  Future<void> _end() async {
    ticker?.cancel();
    final p = await SharedPreferences.getInstance();
    final best = p.getInt('best') ?? 0;
    final isRecord = score > best;
    if (isRecord) await p.setInt('best', score);
    await p.setInt('games', (p.getInt('games') ?? 0) + 1);
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(
        builder: (_) => ResultScreen(
          brands: widget.brands,
          score: score,
          best: max(best, score),
          record: isRecord,
          okName: okName,
          okYear: okYear,
          okPart: okPart,
          bestStreak: bestStreak,
          rounds: round,
        ),
      ),
    );
  }

  Future<bool> _confirmExit() async {
    final r = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('إنهاء اللعبة؟'),
        content: const Text('ستضيع نتيجة هذه اللعبة.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('متابعة اللعب')),
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('إنهاء')),
        ],
      ),
    );
    return r ?? false;
  }

  // ---------- الواجهة ----------

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        if (await _confirmExit() && context.mounted) Navigator.of(context).pop();
      },
      child: Scaffold(
        body: SafeArea(
          child: Column(
            children: [
              _topBar(),
              Expanded(child: _body()),
            ],
          ),
        ),
      ),
    );
  }

  Widget _topBar() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(8, 6, 16, 4),
      child: Row(
        children: [
          IconButton(
            icon: const Icon(Icons.close_rounded),
            onPressed: () async {
              if (await _confirmExit() && mounted) Navigator.of(context).pop();
            },
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('الجولة $round من $totalRounds', style: const TextStyle(fontWeight: FontWeight.w700)),
              Text('المستوى $level', style: const TextStyle(color: C.muted, fontSize: 12)),
            ],
          ),
          const Spacer(),
          ...List.generate(
            startLives,
            (i) => Icon(i < lives ? Icons.favorite_rounded : Icons.favorite_border_rounded, color: C.red, size: 20),
          ),
          const SizedBox(width: 12),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(color: C.asphalt, borderRadius: BorderRadius.circular(20)),
            child: Text(
              '$score',
              style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 16),
            ),
          ),
        ],
      ),
    );
  }

  Widget _body() {
    if (loading) {
      return const Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            CircularProgressIndicator(color: C.red),
            SizedBox(height: 14),
            Text('نجهّز السيارة القادمة...', style: TextStyle(color: C.muted)),
          ],
        ),
      );
    }
    if (error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.wifi_off_rounded, size: 48, color: C.muted),
              const SizedBox(height: 12),
              Text(error!, textAlign: TextAlign.center),
              const SizedBox(height: 16),
              FilledButton(onPressed: _beginRound, child: const Text('أعد المحاولة')),
            ],
          ),
        ),
      );
    }
    final d = data!;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _stageHeader(),
        const SizedBox(height: 8),
        _timerBar(),
        const SizedBox(height: 10),
        _image(stage == Stage.part ? d.partImg! : d.carImg),
        const SizedBox(height: 12),
        if (stage == Stage.year) _yearPicker() else _optionsGrid(),
        const SizedBox(height: 12),
        if (answered) _feedback() else _hintButton(),
      ],
    );
  }

  Widget _stageHeader() {
    final d = data!;
    final (IconData icon, String title) = switch (stage) {
      Stage.name => (Icons.blur_on_rounded, 'ما اسم هذه السيارة؟'),
      Stage.year => (Icons.calendar_month_rounded, 'في أي سنة صُنع موديل هذه ${brandOf(d.car).ar} ${d.car.ar}؟'),
      Stage.part => (Icons.build_rounded, 'ما اسم هذه القطعة؟'),
    };
    final steps = [Stage.name, if (d.carImg.year != null) Stage.year, if (d.partImg != null) Stage.part];
    return Row(
      children: [
        Icon(icon, color: C.red),
        const SizedBox(width: 8),
        Expanded(
          child: Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
        ),
        ...steps.map(
          (s) => Container(
            width: 10,
            height: 10,
            margin: const EdgeInsets.only(right: 4),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: s.index < stage.index ? C.green : (s == stage ? C.red : C.line),
            ),
          ),
        ),
      ],
    );
  }

  Widget _timerBar() {
    final f = (timeLeft / totalTime).clamp(0.0, 1.0);
    final color = f > 0.5 ? C.green : (f > 0.25 ? C.amber : C.red);
    return Row(
      children: [
        Expanded(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(value: f, minHeight: 8, color: color, backgroundColor: C.line),
          ),
        ),
        const SizedBox(width: 10),
        SizedBox(
          width: 30,
          child: Text(
            '${timeLeft.ceil()}',
            textAlign: TextAlign.center,
            style: TextStyle(fontWeight: FontWeight.w700, color: color),
          ),
        ),
      ],
    );
  }

  Widget _image(WikiImage img) {
    final d = data!;
    final isName = stage == Stage.name;
    final progress = (timeLeft / totalTime).clamp(0.0, 1.0);
    final blur = (!isName || answered) ? 0.0 : max(1.5, baseBlur * progress * (hintUsed ? 0.5 : 1));
    final scale = (!isName || answered) ? 1.0 : 1 + (startScale - 1) * progress;
    Widget pic = Image.network(
      img.url,
      headers: imageHeaders,
      fit: stage == Stage.part ? BoxFit.contain : BoxFit.cover,
      gaplessPlayback: true,
      errorBuilder: (_, _, _) => Container(
        color: C.line,
        alignment: Alignment.center,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('تعذّر عرض الصورة'),
            TextButton(onPressed: _skipBrokenImage, child: const Text('تخطَّ إلى سيارة أخرى')),
          ],
        ),
      ),
    );
    pic = Transform.scale(scale: scale, alignment: d.focus, child: pic);
    if (blur > 0) {
      pic = ImageFiltered(
        imageFilter: ImageFilter.blur(sigmaX: blur, sigmaY: blur),
        child: pic,
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: Container(
            color: stage == Stage.part ? Colors.white : C.asphalt,
            child: AspectRatio(
              aspectRatio: 4 / 3,
              child: ClipRect(child: pic),
            ),
          ),
        ),
        const SizedBox(height: 4),
        Text(
          answered ? 'الصورة: ${img.title.replaceFirst('File:', '')} (ويكيميديا كومنز)' : 'الصورة من ويكيميديا كومنز',
          style: const TextStyle(fontSize: 10.5, color: C.muted),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      ],
    );
  }

  Widget _optionsGrid() {
    final d = data!;
    final correctLabel = stage == Stage.name ? d.car.id : d.part!.ar;
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 10,
      crossAxisSpacing: 10,
      childAspectRatio: 2.4,
      children: [
        for (var i = 0; i < options.length; i++)
          Builder(
            builder: (_) {
              final gone = removed.contains(i);
              final isRight = options[i] == correctLabel;
              Color bg = C.card, border = C.line, fg = C.ink;
              if (answered && isRight) {
                bg = C.green;
                border = C.green;
                fg = Colors.white;
              } else if (answered && chosen == i) {
                bg = C.red;
                border = C.red;
                fg = Colors.white;
              }
              String title, sub = '';
              if (stage == Stage.name) {
                final m = _model(options[i]);
                title = m.ar;
                sub = brandOf(m).ar;
              } else {
                title = options[i];
              }
              return AnimatedOpacity(
                duration: const Duration(milliseconds: 200),
                opacity: gone ? 0.25 : 1,
                child: Material(
                  color: bg,
                  borderRadius: BorderRadius.circular(14),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: answered || gone ? null : () => _answerOption(i),
                    child: Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: border, width: 1.5),
                      ),
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                      alignment: Alignment.center,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            title,
                            textAlign: TextAlign.center,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: fg,
                              fontWeight: FontWeight.w700,
                              fontSize: stage == Stage.part ? 13.5 : 15.5,
                              decoration: gone ? TextDecoration.lineThrough : null,
                            ),
                          ),
                          if (sub.isNotEmpty)
                            Text(sub, style: TextStyle(color: fg.withValues(alpha: 0.7), fontSize: 11.5)),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
      ],
    );
  }

  Widget _yearPicker() {
    final real = data!.carImg.year;
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 8),
      decoration: BoxDecoration(
        color: C.card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: C.line),
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              IconButton.filledTonal(
                onPressed: answered || yearValue >= yearMax ? null : () => setState(() => yearValue++),
                icon: const Icon(Icons.add_rounded),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: Text(
                  '$yearValue',
                  style: const TextStyle(fontSize: 40, fontWeight: FontWeight.w700, letterSpacing: 1),
                ),
              ),
              IconButton.filledTonal(
                onPressed: answered || yearValue <= yearMin ? null : () => setState(() => yearValue--),
                icon: const Icon(Icons.remove_rounded),
              ),
            ],
          ),
          Slider(
            value: yearValue.toDouble(),
            min: yearMin.toDouble(),
            max: max(yearMin + 1, yearMax).toDouble(),
            divisions: max(1, yearMax - yearMin),
            activeColor: C.red,
            onChanged: answered ? null : (v) => setState(() => yearValue = v.round()),
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('$yearMin', style: const TextStyle(color: C.muted)),
              if (answered && real != null)
                Text(
                  'الصحيح: $real',
                  style: const TextStyle(color: C.green, fontWeight: FontWeight.w700),
                ),
              Text('$yearMax', style: const TextStyle(color: C.muted)),
            ],
          ),
          if (!answered) ...[
            const SizedBox(height: 8),
            FilledButton(onPressed: _answerYear, child: const Text('تأكيد السنة')),
          ],
        ],
      ),
    );
  }

  Widget _hintButton() {
    final text = switch (stage) {
      Stage.name => 'تلميح: احذف نصف الخيارات ووضّح الصورة',
      Stage.year => 'تلميح: ضيّق المدى إلى ثماني سنوات',
      Stage.part => 'تلميح: احذف نصف الخيارات واعرض وظيفة القطعة',
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (hintUsed && stage == Stage.part)
          Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: C.amber.withValues(alpha: 0.15), borderRadius: BorderRadius.circular(12)),
            child: Text('وظيفتها: ${data!.part!.hint}', style: const TextStyle(fontWeight: FontWeight.w500)),
          ),
        OutlinedButton.icon(
          onPressed: hints > 0 && !hintUsed ? _useHint : null,
          icon: const Icon(Icons.lightbulb_outline_rounded, color: C.amber),
          label: Text('$text ($hints)'),
        ),
      ],
    );
  }

  Widget _feedback() {
    final d = data!;
    final String answerLine = switch (stage) {
      Stage.name => '${brandOf(d.car).ar} ${d.car.ar} (${brandOf(d.car).en} ${d.car.en})',
      Stage.year => 'سنة الموديل ${d.carImg.year}',
      Stage.part => d.part!.ar,
    };
    final last =
        lives <= 0 ||
        (round >= totalRounds &&
            (stage == Stage.part ||
                (stage == Stage.year && d.partImg == null) ||
                (stage == Stage.name && d.carImg.year == null && d.partImg == null)));
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: correct ? C.green.withValues(alpha: 0.1) : C.red.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: correct ? C.green : C.red.withValues(alpha: 0.4)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(correct ? Icons.check_circle_rounded : Icons.cancel_rounded, color: correct ? C.green : C.red),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  note ?? (correct ? 'إجابة صحيحة!' : 'إجابة خاطئة'),
                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                ),
              ),
              Text('+$gained', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 18)),
            ],
          ),
          const SizedBox(height: 6),
          Text(answerLine),
          if (streak >= 3) Text('سلسلة صحيحة: $streak 🔥', style: const TextStyle(color: C.amber)),
          const SizedBox(height: 10),
          FilledButton(onPressed: _next, child: Text(last ? 'النتيجة' : 'التالي')),
        ],
      ),
    );
  }
}

class ResultScreen extends StatelessWidget {
  final List<Brand> brands;
  final int score, best, okName, okYear, okPart, bestStreak, rounds;
  final bool record;
  const ResultScreen({
    super.key,
    required this.brands,
    required this.score,
    required this.best,
    required this.record,
    required this.okName,
    required this.okYear,
    required this.okPart,
    required this.bestStreak,
    required this.rounds,
  });

  @override
  Widget build(BuildContext context) {
    Widget row(String a, String b) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(
            child: Text(a, style: const TextStyle(color: C.muted)),
          ),
          Text(b, style: const TextStyle(fontWeight: FontWeight.w700)),
        ],
      ),
    );
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            const SizedBox(height: 20),
            Icon(record ? Icons.emoji_events_rounded : Icons.flag_rounded, size: 72, color: record ? C.amber : C.red),
            const SizedBox(height: 8),
            Text(
              record ? 'رقم قياسي جديد!' : 'انتهت اللعبة',
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 4),
            Text(
              '$score نقطة',
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 40, fontWeight: FontWeight.w700, color: C.red),
            ),
            const SizedBox(height: 20),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: C.card,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: C.line),
              ),
              child: Column(
                children: [
                  row('الجولات', '$rounds'),
                  row('أسماء السيارات الصحيحة', '$okName'),
                  row('سنوات قريبة (فرق سنتين أو أقل)', '$okYear'),
                  row('القطع الصحيحة', '$okPart'),
                  row('أطول سلسلة صحيحة', '$bestStreak'),
                  row('أفضل نتيجة', '$best'),
                ],
              ),
            ),
            const SizedBox(height: 24),
            FilledButton.icon(
              onPressed: () =>
                  Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => GameScreen(brands: brands))),
              icon: const Icon(Icons.replay_rounded),
              label: const Text('العب مجددًا'),
            ),
            const SizedBox(height: 10),
            OutlinedButton(
              onPressed: () => Navigator.of(context).pop(),
              style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(50)),
              child: const Text('الصفحة الرئيسية'),
            ),
          ],
        ),
      ),
    );
  }
}

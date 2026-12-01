import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'data.dart';
import 'game.dart';
import 'theme.dart';

const defaultBrands = {'toyota', 'nissan', 'gmc', 'chevrolet', 'hyundai', 'kia', 'lexus', 'ford'};

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Set<String> selected = {...defaultBrands};
  int best = 0;
  int games = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final p = await SharedPreferences.getInstance();
    setState(() {
      final saved = p.getStringList('brands');
      if (saved != null && saved.isNotEmpty) selected = saved.toSet();
      best = p.getInt('best') ?? 0;
      games = p.getInt('games') ?? 0;
    });
  }

  Future<void> _saveBrands() async {
    final p = await SharedPreferences.getInstance();
    await p.setStringList('brands', selected.toList());
  }

  int get modelCount => brands.where((b) => selected.contains(b.key)).fold(0, (n, b) => n + b.models.length);

  Future<void> _start() async {
    final chosen = brands.where((b) => selected.contains(b.key)).toList();
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => GameScreen(brands: chosen)));
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final canStart = modelCount >= 4;
    return Scaffold(
      body: SafeArea(
        child: CustomScrollView(
          slivers: [
            SliverToBoxAdapter(child: _header()),
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 8),
              sliver: SliverToBoxAdapter(
                child: Row(
                  children: [
                    const Expanded(
                      child: Text('اختر البراندات', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                    ),
                    TextButton(
                      onPressed: () => setState(() {
                        selected = selected.length == brands.length
                            ? {...defaultBrands}
                            : brands.map((b) => b.key).toSet();
                        _saveBrands();
                      }),
                      child: Text(selected.length == brands.length ? 'الافتراضي' : 'تحديد الكل'),
                    ),
                  ],
                ),
              ),
            ),
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              sliver: SliverGrid(
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 3,
                  mainAxisSpacing: 10,
                  crossAxisSpacing: 10,
                  childAspectRatio: 1.15,
                ),
                delegate: SliverChildBuilderDelegate((_, i) => _brandTile(brands[i]), childCount: brands.length),
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 14, 20, 4),
                child: Text(
                  canStart
                      ? 'اخترت ${brands.where((b) => selected.contains(b.key)).length} براند، فيها $modelCount موديلًا.'
                      : 'اختر براندات أكثر (تحتاج اللعبة إلى أربعة موديلات على الأقل).',
                  style: TextStyle(color: canStart ? C.muted : C.red),
                ),
              ),
            ),
            SliverToBoxAdapter(child: _howTo()),
            const SliverToBoxAdapter(child: SizedBox(height: 100)),
          ],
        ),
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
          child: FilledButton.icon(
            onPressed: canStart ? _start : null,
            icon: const Icon(Icons.flag_rounded),
            label: const Text('ابدأ اللعب'),
          ),
        ),
      ),
    );
  }

  Widget _header() {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 16, 16, 8),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(color: C.asphalt, borderRadius: BorderRadius.circular(22)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(color: C.red, borderRadius: BorderRadius.circular(14)),
                child: const Icon(Icons.directions_car_filled_rounded, color: Colors.white, size: 30),
              ),
              const SizedBox(width: 12),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'خمّن السيارة',
                      style: TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w700),
                    ),
                    Text('الاسم، والموديل، والقطع', style: TextStyle(color: Color(0xFFD9CFC2))),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          // خط الطريق
          Row(
            children: List.generate(
              12,
              (i) => Expanded(
                child: Container(
                  height: 4,
                  margin: const EdgeInsets.symmetric(horizontal: 3),
                  color: i.isEven ? C.amber : Colors.transparent,
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),
          Row(children: [_stat('أفضل نتيجة', '$best'), const SizedBox(width: 10), _stat('مرات اللعب', '$games')]),
        ],
      ),
    );
  }

  Widget _stat(String label, String value) => Expanded(
    child: Container(
      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 12),
      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.07), borderRadius: BorderRadius.circular(12)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(color: Color(0xFFBDB2A4), fontSize: 12)),
          Text(
            value,
            style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w700),
          ),
        ],
      ),
    ),
  );

  Widget _brandTile(Brand b) {
    final on = selected.contains(b.key);
    return Material(
      color: on ? C.card : C.paper,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: () => setState(() {
          on ? selected.remove(b.key) : selected.add(b.key);
          _saveBrands();
        }),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: on ? C.red : C.line, width: on ? 2 : 1.2),
          ),
          padding: const EdgeInsets.all(8),
          child: Stack(
            children: [
              Center(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        b.ar,
                        textAlign: TextAlign.center,
                        style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: on ? C.ink : C.muted),
                      ),
                      Text(b.en, style: const TextStyle(fontSize: 11, color: C.muted)),
                    ],
                  ),
                ),
              ),
              if (on)
                const Positioned(top: 0, left: 0, child: Icon(Icons.check_circle_rounded, color: C.red, size: 18)),
            ],
          ),
        ),
      ),
    );
  }

  Widget _howTo() {
    Widget row(IconData i, String t, String s) => Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(i, color: C.red, size: 22),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(t, style: const TextStyle(fontWeight: FontWeight.w700)),
                Text(s, style: const TextStyle(color: C.muted, fontSize: 13)),
              ],
            ),
          ),
        ],
      ),
    );
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: C.card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: C.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('طريقة اللعب', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
          const SizedBox(height: 10),
          row(
            Icons.blur_on_rounded,
            'المرحلة الأولى: اسم السيارة',
            'تظهر صورة مشوّشة تتضح مع الوقت. كلما أجبت أسرع زادت نقاطك.',
          ),
          row(
            Icons.calendar_month_rounded,
            'المرحلة الثانية: سنة الموديل',
            'حدّد السنة. الإجابة الدقيقة تأخذ النقاط كاملة، والقريبة تأخذ جزءًا منها.',
          ),
          row(Icons.build_rounded, 'المرحلة الثالثة: القطعة', 'تعرّف على قطعة السيارة في الصورة.'),
          row(
            Icons.favorite_rounded,
            'ثلاث محاولات وثلاثة تلميحات',
            'كل خطأ يُنقص محاولة. وكل ثلاث جولات ترتفع الصعوبة.',
          ),
        ],
      ),
    );
  }
}

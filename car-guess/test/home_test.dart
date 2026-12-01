import 'package:car_guess/main.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('home renders and brand toggle works', (t) async {
    SharedPreferences.setMockInitialValues({});
    t.view.physicalSize = const Size(1080, 4800);
    t.view.devicePixelRatio = 3;
    await t.pumpWidget(const CarGuessApp());
    await t.pumpAndSettle();
    expect(find.text('خمّن السيارة'), findsWidgets);
    expect(find.text('ابدأ اللعب'), findsOneWidget);
    await t.tap(find.text('تويوتا'));
    await t.pump();
    expect(find.textContaining('اخترت 7'), findsOneWidget);
  });
}

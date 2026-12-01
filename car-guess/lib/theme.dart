import 'package:flutter/material.dart';

class C {
  static const paper = Color(0xFFF5EFE4);
  static const card = Color(0xFFFFFBF4);
  static const ink = Color(0xFF231E19);
  static const muted = Color(0xFF7A6F63);
  static const line = Color(0xFFE3D8C6);
  static const red = Color(0xFFC0392B);
  static const amber = Color(0xFFE19A2B);
  static const green = Color(0xFF2E7D4F);
  static const asphalt = Color(0xFF2D2A27);
}

ThemeData buildTheme() {
  final base = ThemeData(
    useMaterial3: true,
    fontFamily: 'ReadexPro',
    colorScheme: ColorScheme.fromSeed(seedColor: C.red, primary: C.red, surface: C.paper),
    scaffoldBackgroundColor: C.paper,
  );
  return base.copyWith(
    textTheme: base.textTheme.apply(bodyColor: C.ink, displayColor: C.ink),
    appBarTheme: const AppBarTheme(backgroundColor: C.paper, foregroundColor: C.ink, elevation: 0, centerTitle: true),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: C.red,
        foregroundColor: Colors.white,
        minimumSize: const Size.fromHeight(54),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontFamily: 'ReadexPro', fontSize: 17, fontWeight: FontWeight.w700),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: C.ink,
        side: const BorderSide(color: C.line, width: 1.5),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: const TextStyle(fontFamily: 'ReadexPro', fontSize: 15, fontWeight: FontWeight.w500),
      ),
    ),
  );
}

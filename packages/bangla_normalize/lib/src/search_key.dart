// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import 'codes.dart';
import 'normalize.dart';
import 'props.dart';

/// Options for [searchKey].
///
/// Defaults build an orthographic key: the same spelling after [normalize],
/// with digits, Latin case, joiners, and punctuation folded away.
/// Letter folds that change which Bangla letter is written (শ/ষ/স, ণ/ন,
/// ী/ি, ৎ/ত) are off unless requested.
class SearchKeyOptions {
  final bool sibilants;
  final bool nasals;
  final bool vowelLength;
  final bool khandaTa;

  /// When true, decimal digits fold to ASCII `0`–`9`. Defaults to true.
  final bool digits;
  final bool punctuation;
  final bool stripJoiners;

  /// [digits], [punctuation], and [stripJoiners] default to true.
  /// The spelling folds default to false.
  const SearchKeyOptions({
    this.sibilants = false,
    this.nasals = false,
    this.vowelLength = false,
    this.khandaTa = false,
    this.digits = true,
    this.punctuation = true,
    this.stripJoiners = true,
  });
}

/// Key for comparison and indexing. Not for display.
String searchKey(String input, [SearchKeyOptions? options]) {
  final fold = options ?? const SearchKeyOptions();
  final cps = toCodePoints(normalize(input));
  final out = <int>[];
  var pendingSpace = false;

  for (final raw in cps) {
    if (_isSpace(raw)) {
      pendingSpace = true;
      continue;
    }
    var cp = raw;
    if (fold.stripJoiners && (cp == zwj || cp == zwnj)) continue;
    if (_isDroppedFormat(cp)) continue;
    if (fold.digits) cp = _foldDigit(cp);
    if (fold.vowelLength) cp = _foldVowelLength(cp);
    if (fold.sibilants) cp = _foldSibilant(cp);
    if (fold.nasals && cp == 0x09a3) cp = 0x09a8;
    if (fold.khandaTa && cp == khandaTa) cp = ta;
    cp = _foldAsciiCase(cp);
    if (fold.punctuation && isPunctuation(cp)) continue;
    if (pendingSpace && out.isNotEmpty) out.add(0x20);
    pendingSpace = false;
    out.add(cp);
  }
  return fromCodePoints(out);
}

int _foldDigit(int cp) {
  if (cp >= 0x09e6 && cp <= 0x09ef) return 0x30 + (cp - 0x09e6);
  if (cp >= 0x0966 && cp <= 0x096f) return 0x30 + (cp - 0x0966);
  if (cp >= 0x0660 && cp <= 0x0669) return 0x30 + (cp - 0x0660);
  if (cp >= 0x06f0 && cp <= 0x06f9) return 0x30 + (cp - 0x06f0);
  if (cp >= 0xff10 && cp <= 0xff19) return 0x30 + (cp - 0xff10);
  return cp;
}

int _foldVowelLength(int cp) {
  switch (cp) {
    case 0x09c0:
      return 0x09bf;
    case 0x09c2:
      return 0x09c1;
    case 0x0988:
      return 0x0987;
    case 0x098a:
      return 0x0989;
    default:
      return cp;
  }
}

int _foldSibilant(int cp) {
  if (cp == 0x09b6 || cp == 0x09b7) return 0x09b8;
  return cp;
}

int _foldAsciiCase(int cp) {
  if (cp >= 0x41 && cp <= 0x5a) return cp + 0x20;
  if (cp >= 0xff21 && cp <= 0xff3a) return 0x61 + (cp - 0xff21);
  if (cp >= 0xff41 && cp <= 0xff5a) return 0x61 + (cp - 0xff41);
  return cp;
}

bool _isDroppedFormat(int cp) {
  return cp == 0x00ad ||
      cp == 0x200b ||
      cp == 0x200e ||
      cp == 0x200f ||
      cp == 0x2060 ||
      cp == 0xfeff ||
      (cp >= 0x202a && cp <= 0x202e) ||
      (cp >= 0x2066 && cp <= 0x2069);
}

bool _isSpace(int cp) {
  return cp == 0x09 ||
      cp == 0x0a ||
      cp == 0x0b ||
      cp == 0x0c ||
      cp == 0x0d ||
      cp == 0x20 ||
      cp == 0x85 ||
      cp == 0xa0 ||
      (cp >= 0x2000 && cp <= 0x200a) ||
      cp == 0x2028 ||
      cp == 0x2029 ||
      cp == 0x202f ||
      cp == 0x205f ||
      cp == 0x3000;
}

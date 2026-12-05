// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import 'codes.dart';
import 'props.dart';

/// Extended grapheme clusters, including UAX #29 GB9c so a Bangla conjunct
/// stays one cluster. ZWNJ is not Indic_Conjunct_Break=Extend, so ক্‌ষ is
/// two clusters.
///
/// The segmenter does not normalize. Call `graphemes(normalize(text))` when
/// the clusters should follow the orthographic form.
List<String> graphemes(String input) {
  final cps = toCodePoints(input);
  if (cps.isEmpty) return const [];
  final parts = <String>[];
  var start = 0;
  for (var i = 0; i < cps.length - 1; i++) {
    if (_breaksBetween(cps, i)) {
      parts.add(fromCodePoints(cps.sublist(start, i + 1)));
      start = i + 1;
    }
  }
  parts.add(fromCodePoints(cps.sublist(start)));
  return parts;
}

bool _breaksBetween(List<int> cps, int index) {
  final left = gcb(cps[index]);
  final right = gcb(cps[index + 1]);

  if (left == gcbCr && right == gcbLf) return false;
  if (left == gcbControl || left == gcbCr || left == gcbLf) return true;
  if (right == gcbControl || right == gcbCr || right == gcbLf) return true;
  if (left == gcbL &&
      (right == gcbL || right == gcbV || right == gcbLv || right == gcbLvt)) {
    return false;
  }
  if ((left == gcbLv || left == gcbV) && (right == gcbV || right == gcbT)) {
    return false;
  }
  if ((left == gcbLvt || left == gcbT) && right == gcbT) return false;
  if (right == gcbExtend || right == gcbZwj) return false;
  if (right == gcbSpacing) return false;
  if (left == gcbPrepend) return false;
  if (incb(cps[index + 1]) == incbConsonant && _linkerBefore(cps, index)) {
    return false;
  }
  if (isExtendedPictographic(cps[index + 1]) && _emojiZwjBefore(cps, index)) {
    return false;
  }
  if (left == gcbRegional &&
      right == gcbRegional &&
      _regionalRun(cps, index).isOdd) {
    return false;
  }
  return true;
}

bool _linkerBefore(List<int> cps, int index) {
  var cursor = index;
  while (cursor >= 0 && incb(cps[cursor]) == incbExtend) {
    cursor--;
  }
  return cursor >= 0 && incb(cps[cursor]) == incbLinker;
}

bool _emojiZwjBefore(List<int> cps, int index) {
  if (gcb(cps[index]) != gcbZwj) return false;
  var cursor = index - 1;
  while (cursor >= 0 && gcb(cps[cursor]) == gcbExtend) {
    cursor--;
  }
  return cursor >= 0 && isExtendedPictographic(cps[cursor]);
}

int _regionalRun(List<int> cps, int index) {
  var count = 0;
  for (var cursor = index;
      cursor >= 0 && gcb(cps[cursor]) == gcbRegional;
      cursor--) {
    count++;
  }
  return count;
}

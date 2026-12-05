// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import 'codes.dart';

/// `composed` stores য় ড় ঢ় as U+09DF U+09DC U+09DD.
/// `decomposed` stores base + nukta, which is what NFC produces for these three.
/// The nukta is still moved onto its consonant. NFC does not do that when a
/// vowel sign sits between them.
enum NuktaForm { composed, decomposed }

/// Options for [normalize].
class NormalizeOptions {
  /// Whether য়, ড়, and ঢ় are stored as one code point or as base + nukta.
  final NuktaForm nukta;

  /// [nukta] defaults to [NuktaForm.composed].
  const NormalizeOptions({this.nukta = NuktaForm.composed});
}

class _Link {
  int cp;
  bool nukta;
  int preJoiner;
  bool virama;
  int postJoiner;
  _Link(
    this.cp, {
    this.nukta = false,
    this.preJoiner = 0,
    this.virama = false,
    this.postJoiner = 0,
  });
}

class _Parsed {
  final int end;
  final List<int> out;
  _Parsed(this.end, this.out);
}

/// Orthographic normalizer for Bangla text.
///
/// The result is stable for storage and display. It is intentionally not NFC:
/// NFC decomposes য় ড় ঢ়, and it will not reorder two vowel signs that both
/// have combining class 0.
String normalize(String input, [NormalizeOptions? options]) {
  final compose = (options?.nukta ?? NuktaForm.composed) == NuktaForm.composed;
  var cps = toCodePoints(input);
  cps = _stripInvisibles(cps);
  cps = _decomposeBangla(cps);
  cps = _attachNuktas(cps, compose);
  cps = _colonToVisarga(cps);
  return fromCodePoints(_rewriteSyllables(cps, compose));
}

List<int> _stripInvisibles(List<int> cps) {
  final out = <int>[];
  for (var i = 0; i < cps.length; i++) {
    final cp = cps[i];
    if (cp == 0xfeff || cp == 0x200b || cp == 0x2060) continue;
    if (cp == 0x200e || cp == 0x200f) {
      final prev = out.isNotEmpty ? out.last : 0;
      final next = i + 1 < cps.length ? cps[i + 1] : 0;
      if (isBengaliBlock(prev) || isBengaliBlock(next)) continue;
    }
    out.add(cp);
  }
  return out;
}

/// Only the five Bengali canonical decompositions. The rest of the string is left intact.
List<int> _decomposeBangla(List<int> cps) {
  final out = <int>[];
  for (final cp in cps) {
    switch (cp) {
      case signO:
        out.addAll([signE, signAa]);
      case signAu:
        out.addAll([signE, auLength]);
      case rra:
        out.addAll([0x09a1, nukta]);
      case rha:
        out.addAll([0x09a2, nukta]);
      case yya:
        out.addAll([0x09af, nukta]);
      default:
        out.add(cp);
    }
  }
  return out;
}

void _placeNukta(List<int> out, int index, bool compose) {
  final cp = out[index];
  if (cp == rra || cp == rha || cp == yya) {
    if (index + 1 < out.length && out[index + 1] == nukta) {
      out.removeAt(index + 1);
    }
    return;
  }
  final mapped = compose ? composeNukta(cp) : null;
  if (mapped != null) {
    out[index] = mapped;
    if (index + 1 < out.length && out[index + 1] == nukta) {
      out.removeAt(index + 1);
    }
    return;
  }
  if (isConsonant(cp) && (index + 1 >= out.length || out[index + 1] != nukta)) {
    out.insert(index + 1, nukta);
  }
}

/// Put a nukta on the consonant it modifies.
/// Vowel signs have combining class 0, so NFC will not move ় back across ে/া/ী.
List<int> _attachNuktas(List<int> cps, bool compose) {
  final out = <int>[];
  for (final cp in cps) {
    if (cp != nukta) {
      out.add(cp);
      continue;
    }
    if (out.length >= 2 &&
        out.last == virama &&
        isConsonant(out[out.length - 2])) {
      out.removeLast();
      _placeNukta(out, out.length - 1, compose);
      out.add(virama);
      continue;
    }
    var j = out.length - 1;
    while (j >= 0 && (isVowelSign(out[j]) || isBindu(out[j]))) {
      j--;
    }
    if (j >= 0 && isNuktaBase(out[j])) {
      _placeNukta(out, j, compose);
      continue;
    }
    if (out.isNotEmpty && isConsonant(out.last)) {
      _placeNukta(out, out.length - 1, compose);
      continue;
    }
    out.add(nukta);
  }
  return out;
}

List<int> _colonToVisarga(List<int> cps) {
  final out = <int>[];
  for (var i = 0; i < cps.length; i++) {
    final cp = cps[i];
    if ((cp == 0x3a || cp == 0xff1a) && out.isNotEmpty && i + 1 < cps.length) {
      final prev = out.last;
      final next = cps[i + 1];
      if (_isVisargaHost(prev) && isBanglaLetter(next)) {
        out.add(visarga);
        continue;
      }
    }
    out.add(cp);
  }
  return out;
}

bool _isVisargaHost(int cp) =>
    isBanglaLetter(cp) || isVowelSign(cp) || isBindu(cp) || cp == nukta;

List<int> _rewriteSyllables(List<int> cps, bool compose) {
  final out = <int>[];
  var i = 0;
  while (i < cps.length) {
    if (isVowelSign(cps[i]) || isBindu(cps[i])) {
      final leading = <int>[];
      while (i < cps.length && (isVowelSign(cps[i]) || isBindu(cps[i]))) {
        leading.add(cps[i]);
        i++;
      }
      if (i < cps.length &&
          (isConsonant(cps[i]) || isIndependentVowel(cps[i]))) {
        final parsed = _parseCluster(cps, i, leading, compose);
        out.addAll(parsed.out);
        i = parsed.end;
        continue;
      }
      out.addAll(_normalizeMarks(leading));
      continue;
    }
    if (isConsonant(cps[i]) || isIndependentVowel(cps[i])) {
      final parsed = _parseCluster(cps, i, const [], compose);
      out.addAll(parsed.out);
      i = parsed.end;
      continue;
    }
    if (isJoiner(cps[i])) {
      var end = i;
      var sawZwj = false;
      var sawZwnj = false;
      while (end < cps.length && isJoiner(cps[end])) {
        if (cps[end] == zwj) {
          sawZwj = true;
        } else {
          sawZwnj = true;
        }
        end++;
      }
      final prev = i > 0 ? cps[i - 1] : 0;
      final next = end < cps.length ? cps[end] : 0;
      final besideVirama = prev == virama || next == virama;
      final besideBangla = isBengaliBlock(prev) || isBengaliBlock(next);
      if (besideVirama) {
        out.add(sawZwnj ? zwnj : zwj);
      } else if (!besideBangla && (sawZwj || sawZwnj)) {
        out.addAll(cps.sublist(i, end));
      }
      i = end;
      continue;
    }
    if (cps[i] == virama) {
      i++;
      continue;
    }
    out.add(cps[i]);
    i++;
  }
  return out;
}

bool _hasViramaAfterMarks(List<int> cps, int index) {
  var k = index;
  while (k < cps.length &&
      (isVowelSign(cps[k]) || isBindu(cps[k]) || isJoiner(cps[k]))) {
    k++;
  }
  return k < cps.length && cps[k] == virama;
}

({int index, bool zwjSeen, bool zwnjSeen}) _readJoiners(
    List<int> cps, int index) {
  var zwjSeen = false;
  var zwnjSeen = false;
  while (index < cps.length && isJoiner(cps[index])) {
    if (cps[index] == zwj) {
      zwjSeen = true;
    } else {
      zwnjSeen = true;
    }
    index++;
  }
  return (index: index, zwjSeen: zwjSeen, zwnjSeen: zwnjSeen);
}

_Link _fresh(int cp, [bool hasNukta = false]) => _Link(cp, nukta: hasNukta);

bool _canConjunct(int cp, int next) {
  if (!isConsonant(next)) return false;
  if (isIndependentVowel(cp)) return true;
  if (!isConsonant(cp)) return false;
  if (cp == ta && !taConjunct.contains(next)) return false;
  return true;
}

_Parsed _parseCluster(
    List<int> cps, int start, List<int> leading, bool compose) {
  final links = <_Link>[];
  final deferred = <int>[];
  var idx = start;

  while (idx < cps.length) {
    final cp0 = cps[idx];
    final canTake = links.isEmpty
        ? isConsonant(cp0) || isIndependentVowel(cp0)
        : isConsonant(cp0);
    if (!canTake) break;
    idx++;

    var cp = cp0;
    var hasNukta = false;
    if (idx < cps.length && cps[idx] == nukta && isConsonant(cp)) {
      final mapped = compose ? composeNukta(cp) : null;
      if (mapped != null) {
        cp = mapped;
      } else if (cp != rra && cp != rha && cp != yya) {
        hasNukta = true;
      }
      idx++;
      while (idx < cps.length && cps[idx] == nukta) {
        idx++;
      }
    }

    final held = <int>[];
    while (idx < cps.length &&
        (isVowelSign(cps[idx]) || isBindu(cps[idx])) &&
        _hasViramaAfterMarks(cps, idx)) {
      held.add(cps[idx]);
      idx++;
    }

    var preZwj = false;
    if (idx < cps.length &&
        isJoiner(cps[idx]) &&
        _hasViramaAfterMarks(cps, idx)) {
      final joiners = _readJoiners(cps, idx);
      preZwj = joiners.zwjSeen;
      idx = joiners.index;
    }

    if (idx >= cps.length || cps[idx] != virama) {
      links.add(_fresh(cp, hasNukta));
      deferred.addAll(held);
      break;
    }

    idx++;
    while (idx < cps.length && cps[idx] == virama) {
      idx++;
    }
    final post = _readJoiners(cps, idx);
    idx = post.index;
    final postJoiner = post.zwnjSeen ? zwnj : (post.zwjSeen ? zwj : 0);
    final following = <int>[];
    while (idx < cps.length && (isVowelSign(cps[idx]) || isBindu(cps[idx]))) {
      following.add(cps[idx]);
      idx++;
    }
    final after = idx < cps.length ? cps[idx] : 0;
    final vowelTouched = held.any(isVowelSign) || following.any(isVowelSign);
    final preJoiner = cp == ra && preZwj ? zwj : 0;

    if (postJoiner == zwnj) {
      links.add(_Link(cp, nukta: hasNukta, virama: true, postJoiner: zwnj));
      deferred.addAll(held);
      deferred.addAll(following);
      break;
    }

    // Unicode 4.0 encoded khanda ta as ta + hasanta + ZWJ, in either joiner order.
    if (cp == ta && !vowelTouched && (postJoiner == zwj || preZwj)) {
      links.add(_fresh(khandaTa));
      idx -= following.length;
      break;
    }

    if (_canConjunct(cp, after) && isConsonant(after)) {
      links.add(_Link(
        cp,
        nukta: hasNukta,
        preJoiner: preJoiner,
        virama: true,
        postJoiner: postJoiner == zwj ? zwj : 0,
      ));
      deferred.addAll(held);
      deferred.addAll(following);
      continue;
    }

    if (vowelTouched || isIndependentVowel(cp)) {
      links.add(_fresh(cp, hasNukta && isConsonant(cp)));
      deferred.addAll(held);
      deferred.addAll(following);
      break;
    }

    if (cp == ta) {
      links.add(_fresh(khandaTa));
      idx -= following.length;
      break;
    }

    links.add(_Link(
      cp,
      nukta: hasNukta,
      preJoiner: preJoiner,
      virama: true,
      postJoiner: postJoiner == zwj ? zwj : 0,
    ));
    idx -= following.length;
    break;
  }

  final trailing = <int>[];
  while (idx < cps.length && (isVowelSign(cps[idx]) || isBindu(cps[idx]))) {
    trailing.add(cps[idx]);
    idx++;
  }

  var marks = _normalizeMarks([...leading, ...deferred, ...trailing]);
  final folded = _foldAtomicVowel(links, marks);
  marks = folded.marks;
  final emitted = _emitLinks(folded.links)..addAll(marks);
  return _Parsed(idx, emitted);
}

List<int> _emitLinks(List<_Link> links) {
  final out = <int>[];
  for (final link in links) {
    out.add(link.cp);
    if (link.nukta) out.add(nukta);
    if (link.preJoiner != 0) out.add(link.preJoiner);
    if (link.virama) out.add(virama);
    if (link.postJoiner != 0) out.add(link.postJoiner);
  }
  return out;
}

List<int> _normalizeMarks(List<int> marks) {
  if (marks.isEmpty) return [];
  final sorted = List<int>.of(marks)
    ..sort((a, b) {
      final byRank = markRank(a).compareTo(markRank(b));
      if (byRank != 0) return byRank;
      return a.compareTo(b);
    });
  final deduped = <int>[];
  for (final mark in sorted) {
    if (deduped.isNotEmpty && deduped.last == mark) continue;
    deduped.add(mark);
  }
  final hasE = deduped.contains(signE);
  final hasAa = deduped.contains(signAa);
  final hasAuLen = deduped.contains(auLength);
  if (hasE && hasAa && !hasAuLen) {
    return _normalizeMarks(_replacePair(deduped, signE, signAa, signO));
  }
  if (hasE && hasAuLen && !hasAa) {
    return _normalizeMarks(_replacePair(deduped, signE, auLength, signAu));
  }
  return deduped;
}

List<int> _replacePair(List<int> marks, int a, int b, int composed) {
  final out = <int>[];
  var placed = false;
  for (final mark in marks) {
    if (mark == a || mark == b) {
      if (!placed) {
        out.add(composed);
        placed = true;
      }
      continue;
    }
    out.add(mark);
  }
  return out;
}

({List<_Link> links, List<int> marks}) _foldAtomicVowel(
    List<_Link> links, List<int> marks) {
  if (links.length != 1) return (links: links, marks: marks);
  final base = links.first;
  if (base.virama ||
      base.nukta ||
      base.preJoiner != 0 ||
      base.postJoiner != 0) {
    return (links: links, marks: marks);
  }
  final vowels = marks.where(isVowelSign).toList();
  final bindus = marks.where(isBindu).toList();
  if (vowels.length != 1) return (links: links, marks: marks);
  final vowel = vowels.first;
  int? mapped;
  if (base.cp == letterA) {
    mapped = aPlus[vowel];
  } else if (base.cp == letterVocalicR && vowel == signVocalicR) {
    mapped = letterVocalicRr;
  } else if (base.cp == letterVocalicL && vowel == 0x09e2) {
    mapped = letterVocalicLl;
  }
  if (mapped == null) return (links: links, marks: marks);
  return (links: [_fresh(mapped)], marks: bindus);
}

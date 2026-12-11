// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import 'dart:convert';
import 'dart:io';

import 'package:bangla_normalize/bangla_normalize.dart';
import 'package:bangla_normalize/src/props.dart';
import 'package:test/test.dart';

void main() {
  final fixtures =
      jsonDecode(_fixtureFile().readAsStringSync()) as Map<String, dynamic>;

  for (final raw in fixtures['normalize'] as List<dynamic>) {
    final item = raw as Map<String, dynamic>;
    test('normalize ${item['id']}', () {
      final options =
          _normalizeOptions(item['options'] as Map<String, dynamic>?);
      final input = item['input'] as String;
      final expected = item['expected'] as String;
      final actual = normalize(input, options);
      expect(actual, expected, reason: item['note'] as String?);
      expect(normalize(actual, options), expected);
      expect(expected != item['nfc'], item['nfcDiffers']);
    });
  }

  for (final raw in fixtures['searchKey'] as List<dynamic>) {
    final item = raw as Map<String, dynamic>;
    test('searchKey ${item['id']}', () {
      final options = _searchOptions(item['options'] as Map<String, dynamic>?);
      expect(searchKey(item['input'] as String, options), item['expected'],
          reason: item['note'] as String?);
    });
  }

  for (final raw in fixtures['graphemes'] as List<dynamic>) {
    final item = raw as Map<String, dynamic>;
    test('graphemes ${item['id']}', () {
      expect(graphemes(item['input'] as String),
          (item['expected'] as List<dynamic>).cast<String>(),
          reason: item['note'] as String?);
    });
  }

  final tokenizeFixtures =
      jsonDecode(_fixtureNamed('tokenize.json').readAsStringSync())
          as List<dynamic>;
  for (final raw in tokenizeFixtures) {
    final item = raw as Map<String, dynamic>;
    test('tokenize ${item['id']}', () {
      expect(
        tokenize(item['input'] as String,
            _tokenizeOptions(item['options'] as Map<String, dynamic>?)),
        (item['expected'] as List<dynamic>).cast<String>(),
        reason: item['note'] as String?,
      );
    });
  }

  test('unicode property sanity', () {
    expect(gcb(0x09cd), gcbExtend);
    expect(incb(0x09cd), incbLinker);
    expect(gcb(0x200c), gcbExtend);
    expect(incb(0x200c), incbNone);
    expect(gcb(0x200d), gcbZwj);
    expect(incb(0x200d), incbExtend);
    expect(incb(0x0995), incbConsonant);
    expect(incb(0x09ce), incbNone);
  });
}

NormalizeOptions? _normalizeOptions(Map<String, dynamic>? raw) {
  if (raw == null) return null;
  final nukta =
      raw['nukta'] == 'decomposed' ? NuktaForm.decomposed : NuktaForm.composed;
  return NormalizeOptions(nukta: nukta);
}

SearchKeyOptions? _searchOptions(Map<String, dynamic>? raw) {
  if (raw == null) return null;
  bool flag(String key, bool fallback) =>
      raw[key] is bool ? raw[key] as bool : fallback;
  return SearchKeyOptions(
    sibilants: flag('sibilants', false),
    nasals: flag('nasals', false),
    vowelLength: flag('vowelLength', false),
    khandaTa: flag('khandaTa', false),
    digits: flag('digits', true),
    punctuation: flag('punctuation', true),
    stripJoiners: flag('stripJoiners', true),
  );
}

TokenizeOptions? _tokenizeOptions(Map<String, dynamic>? raw) {
  if (raw == null) return null;
  bool flag(String key, bool fallback) =>
      raw[key] is bool ? raw[key] as bool : fallback;
  return TokenizeOptions(
    fold: flag('fold', false),
    foldChandrabindu: flag('foldChandrabindu', false),
    search: _searchOptions(raw['search'] as Map<String, dynamic>?) ??
        const SearchKeyOptions(),
  );
}

File _fixtureFile() => _fixtureNamed('cases.json');

File _fixtureNamed(String name) {
  final candidates = [
    File('../../fixtures/$name'),
    File('fixtures/$name'),
  ];
  for (final file in candidates) {
    if (file.existsSync()) return file;
  }
  var dir = File(Platform.script.toFilePath()).parent;
  for (var i = 0; i < 6; i++) {
    final candidate = File('${dir.path}/fixtures/$name');
    if (candidate.existsSync()) return candidate;
    final parent = dir.parent;
    if (parent.path == dir.path) break;
    dir = parent;
  }
  throw StateError('fixtures/$name not found from ${Directory.current.path}');
}

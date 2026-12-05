// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

/// Bengali block constants and classifiers. Names follow the Unicode character names.
library;

const int virama = 0x09cd;
const int nukta = 0x09bc;
const int zwj = 0x200d;
const int zwnj = 0x200c;
const int khandaTa = 0x09ce;
const int ta = 0x09a4;
const int ra = 0x09b0;
const int signAa = 0x09be;
const int signI = 0x09bf;
const int signIi = 0x09c0;
const int signU = 0x09c1;
const int signUu = 0x09c2;
const int signVocalicR = 0x09c3;
const int signE = 0x09c7;
const int signAi = 0x09c8;
const int signO = 0x09cb;
const int signAu = 0x09cc;
const int auLength = 0x09d7;
const int candrabindu = 0x0981;
const int anusvara = 0x0982;
const int visarga = 0x0983;
const int letterA = 0x0985;
const int letterAa = 0x0986;
const int letterI = 0x0987;
const int letterIi = 0x0988;
const int letterU = 0x0989;
const int letterUu = 0x098a;
const int letterVocalicR = 0x098b;
const int letterVocalicL = 0x098c;
const int letterVocalicRr = 0x09e0;
const int letterVocalicLl = 0x09e1;
const int letterE = 0x098f;
const int letterAi = 0x0990;
const int letterO = 0x0993;
const int letterAu = 0x0994;
const int rra = 0x09dc;
const int rha = 0x09dd;
const int yya = 0x09df;

/// Dead ta stays a conjunct only before these consonants (Unicode §12.2).
const Set<int> taConjunct = {
  0x09a4, // ta
  0x09a5, // tha
  0x09a8, // na
  0x09ac, // ba
  0x09ae, // ma
  0x09af, // ya
  0x09b0, // ra
};

const Set<int> _independent = {
  letterA,
  letterAa,
  letterI,
  letterIi,
  letterU,
  letterUu,
  letterVocalicR,
  letterVocalicL,
  letterE,
  letterAi,
  letterO,
  letterAu,
  letterVocalicRr,
  letterVocalicLl,
};

/// অ + matra, after two-part signs have been composed.
const Map<int, int> aPlus = {
  signAa: letterAa,
  signI: letterI,
  signIi: letterIi,
  signU: letterU,
  signUu: letterUu,
  signVocalicR: letterVocalicR,
  0x09c4: letterVocalicRr,
  signE: letterE,
  signAi: letterAi,
  signO: letterO,
  signAu: letterAu,
};

int? composeNukta(int cp) {
  switch (cp) {
    case 0x09a1:
      return rra;
    case 0x09a2:
      return rha;
    case 0x09af:
      return yya;
    default:
      return null;
  }
}

bool isConsonant(int cp) {
  return (cp >= 0x0995 && cp <= 0x09a8) ||
      (cp >= 0x09aa && cp <= 0x09b0) ||
      cp == 0x09b2 ||
      (cp >= 0x09b6 && cp <= 0x09b9) ||
      cp == rra ||
      cp == rha ||
      cp == yya ||
      cp == 0x09f0 ||
      cp == 0x09f1;
}

bool isIndependentVowel(int cp) => _independent.contains(cp);

bool isBanglaLetter(int cp) =>
    isConsonant(cp) || isIndependentVowel(cp) || cp == khandaTa;

bool isVowelSign(int cp) {
  return cp == signAa ||
      cp == signI ||
      (cp >= 0x09c0 && cp <= 0x09c4) ||
      cp == signE ||
      cp == signAi ||
      cp == signO ||
      cp == signAu ||
      cp == auLength ||
      cp == 0x09e2 ||
      cp == 0x09e3;
}

bool isBindu(int cp) => cp == candrabindu || cp == anusvara || cp == visarga;

bool isJoiner(int cp) => cp == zwj || cp == zwnj;

bool isBengaliBlock(int cp) => cp >= 0x0980 && cp <= 0x09ff;

bool isNuktaBase(int cp) {
  return cp == 0x09a1 ||
      cp == 0x09a2 ||
      cp == 0x09af ||
      cp == rra ||
      cp == rha ||
      cp == yya;
}

/// Stable mark order: pre-base, below, post-base, then candrabindu, anusvara, visarga.
int markRank(int cp) {
  switch (cp) {
    case signI:
      return 1;
    case signE:
      return 2;
    case signAi:
      return 3;
    case signU:
      return 10;
    case signUu:
      return 11;
    case signVocalicR:
      return 12;
    case 0x09c4:
      return 13;
    case 0x09e2:
      return 14;
    case 0x09e3:
      return 15;
    case signAa:
      return 20;
    case signIi:
      return 21;
    case auLength:
      return 22;
    case signO:
      return 23;
    case signAu:
      return 24;
    case candrabindu:
      return 30;
    case anusvara:
      return 31;
    case visarga:
      return 32;
    default:
      return 50;
  }
}

List<int> toCodePoints(String input) => input.runes.toList();

String fromCodePoints(List<int> cps) => String.fromCharCodes(cps);

// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import 'package:bangla_normalize/bangla_normalize.dart';

void main() {
  print(normalize('রযে\u09BCছে'));
  print(searchKey('১২।'));
  print(graphemes('ক্ষমা'));
  print(tokenize('কাটা। কোটা', const TokenizeOptions(fold: true)));
}

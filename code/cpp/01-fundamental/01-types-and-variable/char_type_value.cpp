#include <iostream>

int main() {
  char ch = 'A';
  int value = 66;
  std::cout << "字符: " << ch << '\n';
  std::cout << "编码值: " << static_cast<int>(ch) << '\n';
  std::cout << '\n';

  std::cout << "整数 66 对应的字符: " << static_cast<char>(value) << '\n';
  std::cout << '\n';

  std::cout << "字符 '0' 的编码值: " << static_cast<int>('0') << '\n';
  std::cout << "整数 0 的数值: " << 0 << '\n';

  return 0;
}
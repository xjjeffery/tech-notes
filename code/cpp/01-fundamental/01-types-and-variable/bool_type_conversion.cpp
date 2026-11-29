#include <iostream>

int main() {
  std::cout << std::boolalpha;

  std::cout << "=== 数值类型转换为布尔型 ===\n";
  std::cout << "0:     " << static_cast<bool>(0) << '\n';
  std::cout << "1:     " << static_cast<bool>(1) << '\n';
  std::cout << "-1:    " << static_cast<bool>(-1) << '\n';
  std::cout << "100:   " << static_cast<bool>(100) << '\n';
  std::cout << "0.0:   " << static_cast<bool>(0.0) << '\n';
  std::cout << "0.01:  " << static_cast<bool>(0.01) << '\n';
  std::cout << '\n';

  std::cout << "=== 布尔型转换为整型 ===\n";
  std::cout << "true:  " << static_cast<int>(true) << '\n';
  std::cout << "false: " << static_cast<int>(false) << '\n';
  std::cout << '\n';

  std::cout << "sizeof(bool): " << sizeof(bool) << '\n';

  return 0;
}
#include <iostream>

int main() {
  bool is_connected = true;
  bool is_initialized = true;
  bool has_error = false;

  int count = is_connected + is_initialized + has_error;

  std::cout << std::boolalpha;

  std::cout << "设备已连接: " << is_connected << '\n';
  std::cout << "设备已初始化: " << is_initialized << '\n';
  std::cout << "设备存在故障: " << has_error << '\n';
  std::cout << '\n';

  std::cout << "满足的条件数量: " << count << '\n';

  return 0;
}
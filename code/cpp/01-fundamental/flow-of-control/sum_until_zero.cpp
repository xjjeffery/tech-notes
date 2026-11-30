#include <iostream>

int main() {
  int sum = 0;
  int number = 0;
  std::cout << "请输入数字（输入 0 结束）: ";
  std::cin >> number;

  while (number != 0) {
    sum += number;
    std::cout << "当前累加和: " << sum << '\n';
    std::cout << "请输入数字（输入 0 结束）: ";
    std::cin >> number;
  }

  std::cout << "最终结果: " << sum << '\n';
  return 0;
}
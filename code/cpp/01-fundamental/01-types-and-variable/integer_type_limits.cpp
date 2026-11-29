#include <cstdint>
#include <iostream>
#include <limits>

int main() {
  std::cout << "=== 整数类型的范围 ===" << std::endl;
  std::cout << "short: [" << std::numeric_limits<short>::min() << ", " << std::numeric_limits<short>::max() << "]"
            << std::endl;
  std::cout << "int: [" << std::numeric_limits<int>::min() << ", " << std::numeric_limits<int>::max() << "]"
            << std::endl;
  std::cout << "long: [" << std::numeric_limits<long>::min() << ", " << std::numeric_limits<long>::max() << "]"
            << std::endl;
  std::cout << "long long: [" << std::numeric_limits<long long>::min() << ", " << std::numeric_limits<long long>::max()
            << "]" << std::endl;
  std::cout << "int8_t: [" << (int)std::numeric_limits<std::int8_t>::min() << ", "
            << (int)std::numeric_limits<std::int8_t>::max() << "]" << std::endl;
  std::cout << "int16_t: [" << std::numeric_limits<std::int16_t>::min() << ", "
            << std::numeric_limits<std::int16_t>::max() << "]" << std::endl;
  std::cout << "int32_t: [" << std::numeric_limits<std::int32_t>::min() << ", "
            << std::numeric_limits<std::int32_t>::max() << "]" << std::endl;
  std::cout << "int64_t: [" << std::numeric_limits<std::int64_t>::min() << ", "
            << std::numeric_limits<std::int64_t>::max() << "]" << std::endl;
  std::cout << std::endl;

  std::cout << "=== 无符号整数类型的范围 ===" << std::endl;
  std::cout << "unsigned short: [" << std::numeric_limits<unsigned short>::min() << ", "
            << std::numeric_limits<unsigned short>::max() << "]" << std::endl;
  std::cout << "unsigned int: [" << std::numeric_limits<unsigned int>::min() << ", "
            << std::numeric_limits<unsigned int>::max() << "]" << std::endl;
  std::cout << "unsigned long: [" << std::numeric_limits<unsigned long>::min() << ", "
            << std::numeric_limits<unsigned long>::max() << "]" << std::endl;
  std::cout << "unsigned long long: [" << std::numeric_limits<unsigned long long>::min() << ", "
            << std::numeric_limits<unsigned long long>::max() << "]" << std::endl;
  std::cout << "uint8_t: [" << (int)std::numeric_limits<std::uint8_t>::min() << ", "
            << (int)std::numeric_limits<std::uint8_t>::max() << "]" << std::endl;
  std::cout << "uint16_t: [" << std::numeric_limits<std::uint16_t>::min() << ", "
            << std::numeric_limits<std::uint16_t>::max() << "]" << std::endl;
  std::cout << "uint32_t: [" << std::numeric_limits<std::uint32_t>::min() << ", "
            << std::numeric_limits<std::uint32_t>::max() << "]" << std::endl;
  std::cout << "uint64_t: [" << std::numeric_limits<std::uint64_t>::min() << ", "
            << std::numeric_limits<std::uint64_t>::max() << "]" << std::endl;

  return 0;
}
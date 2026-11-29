#include <cstdint>
#include <iostream>

int main() {
  std::cout << "=== 固定宽度整型类型大小（字节）===" << std::endl;
  std::cout << "int8_t:   " << sizeof(std::int8_t) << std::endl;
  std::cout << "int16_t:  " << sizeof(std::int16_t) << std::endl;
  std::cout << "int32_t:  " << sizeof(std::int32_t) << std::endl;
  std::cout << "int64_t:  " << sizeof(std::int64_t) << std::endl;
  std::cout << std::endl;

  std::cout << "=== 无符号固定宽度整型类型大小（字节）===" << std::endl;
  std::cout << "uint8_t:   " << sizeof(std::uint8_t) << std::endl;
  std::cout << "uint16_t:  " << sizeof(std::uint16_t) << std::endl;
  std::cout << "uint32_t:  " << sizeof(std::uint32_t) << std::endl;
  std::cout << "uint64_t:  " << sizeof(std::uint64_t) << std::endl;

  return 0;
}
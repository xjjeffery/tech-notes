#include <iostream>
#include <limits>

int main() {
  std::cout << "char: [" << static_cast<int>(std::numeric_limits<char>::min()) << ", "
            << static_cast<int>(std::numeric_limits<char>::max()) << "]\n";
  std::cout << "signed char: [" << static_cast<int>(std::numeric_limits<signed char>::min()) << ", "
            << static_cast<int>(std::numeric_limits<signed char>::max()) << "]\n";
  std::cout << "unsigned char: [" << static_cast<int>(std::numeric_limits<unsigned char>::min()) << ", "
            << static_cast<int>(std::numeric_limits<unsigned char>::max()) << "]\n";
  std::cout << '\n';

  std::cout << std::boolalpha;
  std::cout << "char is signed: " << std::numeric_limits<char>::is_signed << '\n';

  return 0;
}
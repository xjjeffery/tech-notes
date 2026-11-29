#include <iomanip>
#include <iostream>

int main() {
  double fa = 0.1f;
  double fb = 0.2f;
  double fc = fa + fb;

  // 用高精度输出，看清楚浮点数的真面目
  std::cout << std::setprecision(20);
  std::cout << "0.1f = " << fa << std::endl;
  std::cout << "0.2f = " << fb << std::endl;
  std::cout << "fa + fb = " << fc << std::endl;
  std::cout << "0.3f = " << 0.3f << std::endl;
  std::cout << std::endl;

  if (fc == 0.3f) {
    std::cout << "fa + fb == 0.3f(相等)" << std::endl;
  } else {
    std::cout << "fa + fb != 0.3f(不相等)" << std::endl;
    std::cout << "差值: " << (fc - 0.3f) << std::endl;
  }

  return 0;
}
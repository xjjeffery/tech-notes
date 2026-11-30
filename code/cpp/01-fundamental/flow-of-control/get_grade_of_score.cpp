#include <iostream>

char grade_by_if(int score) {
  if (score >= 90) {
    return 'A';
  } else if (score >= 80) {
    return 'B';
  } else if (score >= 70) {
    return 'C';
  } else if (score >= 60) {
    return 'D';
  } else {
    return 'F';
  }
}

char grade_by_switch(int score) {
  switch (score / 10) {
  case 10:
  case 9:
    return 'A';
  case 8:
    return 'B';
  case 7:
    return 'C';
  case 6:
    return 'D';
  default:
    return 'F';
  }
}

int main() {
  int score = 0;
  std::cout << "请输入成绩（0-100）: ";
  std::cin >> score;

  if (score < 0 || score > 100) {
    std::cout << "输入的成绩无效!\n";
    return -1;
  }

  char grade = grade_by_if(score);
  std::cout << "if-eles 判定结果: " << grade << '\n';

  grade = grade_by_switch(score);
  std::cout << "switch 判定结果: " << grade << '\n';

  std::cout << "是否及格: " << (score >= 60 ? "是" : "否") << '\n';

  return 0;
}
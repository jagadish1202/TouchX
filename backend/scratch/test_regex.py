import re

compact_pattern = re.compile(
    r"^([A-Z]+)(\d{1,2})([A-Z]{3})(\d{2})(\d+)(CE|PE)$",
    re.IGNORECASE
)

cleaned = "NIFTYJUL202624250CE"
match = compact_pattern.match(cleaned)
print("Match found:", match is not None)
if match:
    print("Group 1:", match.group(1))
    print("Group 2:", match.group(2))
    print("Group 3:", match.group(3))
    print("Group 4:", match.group(4))
    print("Group 5:", match.group(5))
    print("Group 6:", match.group(6))

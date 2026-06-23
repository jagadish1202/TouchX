# ==============================================================================
# TouchX Trade AWS Terraform Variables
# Replace the placeholder values below with your actual AWS resource details.
# ==============================================================================

# Target AWS Region (Mumbai is recommended for low-latency Dhan integration)
aws_region = "ap-south-1"

# Target Environment Name (e.g., prod, staging, dev)
environment = "prod"

# The domain name registered in Route 53 or your DNS registrar
domain_name = "touchxtrade.com"

# The existing c7i.large EC2 instance ID running your FastAPI server
existing_ec2_instance_id = "i-PLACEHOLDER_INSTANCE_ID"

# The VPC ID where the EC2 instance resides
existing_vpc_id = "vpc-PLACEHOLDER_VPC_ID"

# The ID of the Security Group currently attached to the EC2 instance
# Terraform will append rules to this group to allow traffic from the Load Balancers
existing_ec2_security_group_id = "sg-PLACEHOLDER_SECURITY_GROUP_ID"

# Public Subnet IDs where the Load Balancers (ALB and NLB) will be deployed.
# Note: You must specify a minimum of 2 public subnets in different Availability Zones (AZs).
alb_subnet_ids = [
  "subnet-PLACEHOLDER_SUBNET_ID_1",
  "subnet-PLACEHOLDER_SUBNET_ID_2"
]

# (Optional) The ARN of the ACM SSL Certificate for touchxtrade.com.
# - For ALB, this can be a certificate in your local region (e.g., ap-south-1).
# - Leave blank ("") if you want to deploy HTTP/TCP routing first without domain mapping.
# - IMPORTANT: For CloudFront, ACM certificates must reside in the us-east-1 region.
ssl_certificate_arn = ""

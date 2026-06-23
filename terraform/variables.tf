variable "aws_region" {
  type        = string
  description = "AWS region to deploy resources"
  default     = "ap-south-1" # Mumbai region is optimal for Dhan API integration
}

variable "environment" {
  type        = string
  description = "Target deployment environment (e.g., dev, prod, staging)"
  default     = "prod"
}

variable "domain_name" {
  type        = string
  description = "The primary domain name for the application"
  default     = "touchxtrade.com"
}

variable "existing_ec2_instance_id" {
  type        = string
  description = "The ID of the existing c7i.large EC2 instance running the FastAPI backend"
}

variable "existing_vpc_id" {
  type        = string
  description = "The VPC ID where the EC2 instance resides"
}

variable "existing_ec2_security_group_id" {
  type        = string
  description = "The ID of the security group attached to the EC2 instance to restrict inbound access"
}

variable "alb_subnet_ids" {
  type        = list(string)
  description = "List of public subnet IDs in the VPC where the ALB will be created (minimum of 2 subnets in different availability zones)"
}

variable "ssl_certificate_arn" {
  type        = string
  description = "The ARN of the ACM SSL Certificate for the domain (touchxtrade.com). Note: For CloudFront, the ACM cert must be in us-east-1."
  default     = ""
}

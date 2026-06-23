# Security Group for the Application Load Balancer
resource "aws_security_group" "alb_sg" {
  name        = "${var.domain_name}-alb-sg-${var.environment}"
  description = "Security Group for Application Load Balancer"
  vpc_id      = var.existing_vpc_id

  # Allow HTTP ingress (for redirecting to HTTPS)
  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  # Allow HTTPS ingress
  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  # Allow all outbound traffic
  ingress {
    from_port   = 8000
    to_port     = 8000
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"] # For health check target tests if needed
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  tags = {
    Name        = "${var.domain_name}-alb-sg"
    Environment = var.environment
  }
}

# Restrict the EC2 instance's security group to only accept traffic from the ALB SG on port 8000
resource "aws_security_group_rule" "allow_alb_to_ec2" {
  type                     = "ingress"
  from_port                = 8000
  to_port                  = 8000
  protocol                 = "tcp"
  source_security_group_id = aws_security_group.alb_sg.id
  security_group_id        = var.existing_ec2_security_group_id
  description              = "Allow traffic from TouchX ALB only"
}

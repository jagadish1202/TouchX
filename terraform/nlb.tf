# Network Load Balancer (NLB) for Ultra-Low Latency WebSocket / TCP Traffic
resource "aws_lb" "nlb" {
  name               = "${var.domain_name}-nlb-${var.environment}"
  internal           = false
  load_balancer_type = "network"
  subnets            = var.alb_subnet_ids # Reuses public subnet IDs

  enable_deletion_protection = false

  tags = {
    Name        = "${var.domain_name}-nlb"
    Environment = var.environment
  }
}

# TCP Target Group pointing to FastAPI running on port 8000
resource "aws_lb_target_group" "nlb_backend" {
  name        = "${var.domain_name}-nlb-tg-${var.environment}"
  port        = 8000
  protocol    = "TCP"
  vpc_id      = var.existing_vpc_id
  target_type = "instance"

  # TCP health check on port 8000
  health_check {
    enabled             = true
    port                = "8000"
    protocol            = "TCP"
    interval            = 30
    healthy_threshold   = 3
    unhealthy_threshold = 3
  }

  tags = {
    Name        = "${var.domain_name}-nlb-backend-tg"
    Environment = var.environment
  }
}

# Attach existing c7i.large EC2 instance to the NLB Target Group
resource "aws_lb_target_group_attachment" "nlb_backend_attachment" {
  target_group_arn = aws_lb_target_group.nlb_backend.arn
  target_id        = var.existing_ec2_instance_id
  port             = 8000
}

# Standard TCP Listener (Port 80)
resource "aws_lb_listener" "nlb_tcp" {
  load_balancer_arn = aws_lb.nlb.arn
  port              = "80"
  protocol          = "TCP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.nlb_backend.arn
  }
}

# Secure TLS Listener (Port 443) - Created only if SSL certificate ARN is provided
# Performs TLS termination at the NLB layer and forwards raw TCP stream to FastAPI on port 8000
resource "aws_lb_listener" "nlb_tls" {
  count             = var.ssl_certificate_arn != "" ? 1 : 0
  load_balancer_arn = aws_lb.nlb.arn
  port              = "443"
  protocol          = "TLS"
  ssl_policy        = "ELBSecurityPolicy-2016-08"
  certificate_arn   = var.ssl_certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.nlb_backend.arn
  }
}

# Security rule to allow TCP traffic from NLB subnets to the EC2 Instance on port 8000
# NLBs do not have security groups in basic configurations (IP is preserved), so we whitelist subnet traffic.
resource "aws_security_group_rule" "allow_nlb_to_ec2" {
  type              = "ingress"
  from_port         = 8000
  to_port           = 8000
  protocol          = "tcp"
  cidr_blocks       = ["0.0.0.0/0"] # whitelists public TCP routing to the EC2 target (or narrow it to target VPC/Subnets)
  security_group_id = var.existing_ec2_security_group_id
  description       = "Allow traffic from TouchX NLB on port 8000"
}

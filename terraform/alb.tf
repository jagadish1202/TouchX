# Application Load Balancer
resource "aws_lb" "alb" {
  name               = "${var.domain_name}-alb-${var.environment}"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb_sg.id]
  subnets            = var.alb_subnet_ids

  enable_deletion_protection = false

  tags = {
    Name        = "${var.domain_name}-alb"
    Environment = var.environment
  }
}

# Target Group pointing to FastAPI running on port 8000
resource "aws_lb_target_group" "backend" {
  name        = "${var.domain_name}-tg-${var.environment}"
  port        = 8000
  protocol    = "HTTP"
  vpc_id      = var.existing_vpc_id
  target_type = "instance"

  health_check {
    enabled             = true
    path                = "/" # Root route returns status: online
    port                = "8000"
    protocol            = "HTTP"
    matcher             = "200"
    interval            = 30
    timeout             = 5
    healthy_threshold   = 3
    unhealthy_threshold = 3
  }

  tags = {
    Name        = "${var.domain_name}-backend-tg"
    Environment = var.environment
  }
}

# Attach existing c7i.large EC2 instance to Target Group
resource "aws_lb_target_group_attachment" "backend_attachment" {
  target_group_arn = aws_lb_target_group.backend.arn
  target_id        = var.existing_ec2_instance_id
  port             = 8000
}

# Default HTTP Listener (Port 80)
# Dynamic behavior depending on whether an SSL Certificate is supplied
resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.alb.arn
  port              = "80"
  protocol          = "HTTP"

  default_action {
    type = var.ssl_certificate_arn != "" ? "redirect" : "forward"

    # Forward block used if no SSL certificate
    target_group_arn = var.ssl_certificate_arn != "" ? null : aws_lb_target_group.backend.arn

    # Redirect block used if SSL certificate is present
    dynamic "redirect" {
      for_each = var.ssl_certificate_arn != "" ? [1] : []
      content {
        port        = "443"
        protocol    = "HTTPS"
        status_code = "HTTP_301"
      }
    }
  }
}

# Secure HTTPS Listener (Port 443) - Created only if SSL certificate ARN is provided
resource "aws_lb_listener" "https" {
  count             = var.ssl_certificate_arn != "" ? 1 : 0
  load_balancer_arn = aws_lb.alb.arn
  port              = "443"
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-2016-08"
  certificate_arn   = var.ssl_certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.backend.arn
  }
}

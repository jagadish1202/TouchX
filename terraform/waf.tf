# CloudFront Web Application Firewall (WAF)
# Associated with the CloudFront CDN, so must be created in us-east-1 (N. Virginia)
resource "aws_wafv2_web_acl" "cloudfront_waf" {
  provider = aws.us_east_1

  name        = "${var.domain_name}-waf-acl-${var.environment}"
  description = "WAF Web ACL protecting CloudFront distribution for touchxtrade"
  scope       = "CLOUDFRONT"

  default_action {
    allow {}
  }

  # 1. AWS Managed Common Rule Set (Core Rules protecting against typical web vulnerabilities)
  rule {
    name     = "AWSManagedRulesCommonRuleSet"
    priority = 1

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesCommonRuleSet"
        vendor_name = "AWS"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "WAFCommonRulesMetric"
      sampled_requests_enabled   = true
    }
  }

  # 2. AWS Managed SQL Injection Rule Set
  rule {
    name     = "AWSManagedRulesSQLiRuleSet"
    priority = 2

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesSQLiRuleSet"
        vendor_name = "AWS"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "WAFSQLiRulesMetric"
      sampled_requests_enabled   = true
    }
  }

  # 3. Custom Rate Limiting Rule (IP-based throttling)
  rule {
    name     = "IPRateLimit"
    priority = 3

    action {
      block {}
    }

    statement {
      rate_based_statement {
        limit              = 1000 # Max 1000 requests per 5 minutes per IP address
        aggregate_key_type = "IP"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "WAFRateLimitMetric"
      sampled_requests_enabled   = true
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "CloudFrontWAFWebACL"
    sampled_requests_enabled   = true
  }

  tags = {
    Name        = "${var.domain_name}-waf"
    Environment = var.environment
  }
}

# CloudFront Origin Access Control (OAC) for S3
resource "aws_cloudfront_origin_access_control" "oac" {
  name                              = "${var.domain_name}-oac-${var.environment}"
  description                       = "Origin Access Control for S3 frontend bucket"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# CloudFront Distribution
resource "aws_cloudfront_distribution" "cdn" {
  enabled             = true
  is_ipv6_enabled     = true
  default_root_object = "index.html"
  web_acl_id          = aws_wafv2_web_acl.cloudfront_waf.arn

  # Dynamic domain aliases - active only if ACM certificate is provided
  aliases = var.ssl_certificate_arn != "" ? [var.domain_name, "www.${var.domain_name}"] : []

  # Origin 1: React Static Assets (S3)
  origin {
    domain_name              = aws_s3_bucket.frontend.bucket_regional_domain_name
    origin_id                = "S3-Frontend"
    origin_access_control_id = aws_cloudfront_origin_access_control.oac.id
  }

  # Origin 2: FastAPI Backend APIs (ALB)
  origin {
    domain_name = aws_lb.alb.dns_name
    origin_id   = "ALB-Backend"

    custom_origin_config {
      http_port                = 80
      https_port               = 443
      origin_protocol_policy   = var.ssl_certificate_arn != "" ? "https-only" : "http-only"
      origin_ssl_protocols     = ["TLSv1.2"]
      origin_read_timeout      = 60
      origin_keepalive_timeout = 5
    }
  }

  # Default Cache Behavior: Route static frontend assets (S3)
  default_cache_behavior {
    target_origin_id       = "S3-Frontend"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]

    # Managed CachingOptimized cache policy
    cache_policy_id = "658327ea-f89d-4fab-a63d-7e88639e58f6"
  }

  # Ordered Cache Behavior 1: FastAPI REST APIs (/api/*)
  ordered_cache_behavior {
    path_pattern           = "/api/*"
    target_origin_id       = "ALB-Backend"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods         = ["GET", "HEAD"]

    # Managed CachingDisabled cache policy (no caching for live APIs)
    cache_policy_id = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad"

    # Managed AllViewerAndCloudFrontHeaders-2022-06 origin request policy
    # Necessary to forward Authorization, Cookies, Host Header, and query parameters to FastAPI
    origin_request_policy_id = "33f06b7e-61d8-4a53-a235-a2f8b1133544"
  }

  # Ordered Cache Behavior 2: FastAPI Swagger Docs (/docs)
  ordered_cache_behavior {
    path_pattern           = "/docs"
    target_origin_id       = "ALB-Backend"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]

    cache_policy_id          = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad"
    origin_request_policy_id = "33f06b7e-61d8-4a53-a235-a2f8b1133544"
  }

  # Ordered Cache Behavior 3: OpenAPI Schema (/openapi.json)
  ordered_cache_behavior {
    path_pattern           = "/openapi.json"
    target_origin_id       = "ALB-Backend"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]

    cache_policy_id          = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad"
    origin_request_policy_id = "33f06b7e-61d8-4a53-a235-a2f8b1133544"
  }

  # Single Page Application (SPA) Error Redirect Rules
  custom_error_response {
    error_code            = 403
    response_code         = 200
    response_page_path    = "/index.html"
    error_caching_min_ttl = 10
  }

  custom_error_response {
    error_code            = 404
    response_code         = 200
    response_page_path    = "/index.html"
    error_caching_min_ttl = 10
  }

  # Geolocation & Restriction Configurations
  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  # Viewer Certificates: ACM setup vs default cloudfront domain
  viewer_certificate {
    cloudfront_default_certificate = var.ssl_certificate_arn == "" ? true : false
    acm_certificate_arn            = var.ssl_certificate_arn != "" ? var.ssl_certificate_arn : null
    ssl_support_method             = var.ssl_certificate_arn != "" ? "sni-only" : null
    minimum_protocol_version       = var.ssl_certificate_arn != "" ? "TLSv1.2_2021" : null
  }

  tags = {
    Name        = "${var.domain_name}-cloudfront"
    Environment = var.environment
  }
}

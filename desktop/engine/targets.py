"""Validate a single authorized measurement before resolving its destination."""

import re
import socket
from ipaddress import IPv4Address, IPv4Network

LABEL = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?")
SPECIAL_NETWORKS = (IPv4Network("192.0.0.0/24"), IPv4Network("192.88.99.0/24"))


def public_address(value: str) -> str:
    """Check the resolved address too, even when the input was a hostname."""
    address = IPv4Address(value)
    if value in ("192.0.0.9", "192.0.0.10"):
        return value
    if not address.is_global or address.is_multicast or address.is_reserved:
        raise ValueError("Expected public IPv4")
    if any(address in network for network in SPECIAL_NETWORKS):
        raise ValueError("Special-purpose address")
    return str(address)


def resolve_target(target: str) -> str:
    """The browser sends normalized ASCII hostnames or IPv4 literals."""
    if not target or len(target) > 253:
        raise ValueError("Invalid target length")
    if re.fullmatch(r"[0-9.]+", target):
        return public_address(target)

    labels = target.split(".")
    if len(labels) < 2 or not all(LABEL.fullmatch(label) for label in labels):
        raise ValueError("Invalid hostname")
    if labels[-1].isdigit() or re.fullmatch(r"0x[0-9a-f]*", labels[-1]):
        raise ValueError("Invalid hostname suffix")
    return public_address(socket.gethostbyname(target))


def validate_sample(data: object) -> tuple[str, int]:
    if not isinstance(data, dict):
        raise ValueError("Expected a JSON object")
    if data.get("authorized") is not True or data.get("direct") is not True:
        raise ValueError("Confirmation required")
    target = data.get("target")
    timeout = data.get("timeout")
    if not isinstance(target, str):
        raise ValueError("Invalid target")
    if type(timeout) is not int or not 300 <= timeout <= 5000:
        raise ValueError("Invalid timeout")
    return resolve_target(target), timeout

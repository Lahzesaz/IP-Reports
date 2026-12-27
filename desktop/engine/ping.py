"""Measure one IPv4 echo with the Windows IP Helper API."""

import ctypes
import os
import socket
import sys
from ctypes import wintypes
from functools import cache

IP_REQUEST_TIMEOUT = 11010
INVALID_HANDLE = ctypes.c_void_p(-1).value


class ReplyHeader(ctypes.Structure):
    """Fixed leading fields of ICMP_ECHO_REPLY on both 32- and 64-bit Windows."""

    _fields_ = [
        ("address", wintypes.DWORD),
        ("status", wintypes.DWORD),
        ("round_trip_ms", wintypes.DWORD),
    ]


@cache
def windows_api() -> ctypes.CDLL:
    if os.name != "nt":
        raise OSError("Local ICMP requires Windows")
    api = ctypes.WinDLL("iphlpapi.dll", use_last_error=True)
    api.IcmpCreateFile.argtypes = []
    api.IcmpCreateFile.restype = wintypes.HANDLE
    api.IcmpCloseHandle.argtypes = [wintypes.HANDLE]
    api.IcmpCloseHandle.restype = wintypes.BOOL
    api.IcmpSendEcho.argtypes = [
        wintypes.HANDLE, wintypes.DWORD, ctypes.c_void_p, wintypes.WORD,
        ctypes.c_void_p, ctypes.c_void_p, wintypes.DWORD, wintypes.DWORD,
    ]
    api.IcmpSendEcho.restype = wintypes.DWORD
    return api


def ping(address: str, timeout_ms: int) -> int | None:
    """Return milliseconds or None for a timeout. Other failures pause the run."""
    api = windows_api()
    destination = int.from_bytes(socket.inet_aton(address), sys.byteorder)
    payload = ctypes.create_string_buffer(32)
    # Include space for the full native reply, options, payload and error data.
    reply = ctypes.create_string_buffer(256)
    handle = api.IcmpCreateFile()
    if handle in (None, INVALID_HANDLE):
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        count = api.IcmpSendEcho(
            handle, destination, payload, len(payload), None,
            reply, len(reply), timeout_ms,
        )
        header = ReplyHeader.from_buffer(reply)
        status = header.status if count else ctypes.get_last_error()
        if status == IP_REQUEST_TIMEOUT:
            return None
        if not count or status or header.address != destination:
            raise OSError(status, "No valid echo reply")
        return header.round_trip_ms
    finally:
        api.IcmpCloseHandle(handle)
